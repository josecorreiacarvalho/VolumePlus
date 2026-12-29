import { useCallback, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Alert,
  AppState,
  Platform,
  PermissionsAndroid,
} from "react-native";

import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import Feather from "@expo/vector-icons/Feather";
import Slider from "@react-native-community/slider";
import AsyncStorage from "@react-native-async-storage/async-storage";

import VolumeArc from "../components/VolumeArc";
import VolumeTabBar from "../components/VolumeTabBar";
import { useVolumeTheme } from "../context/VolumeTheme";

import {
  volumeEngine,
  type VolumeState,
} from "../lib/volumeEngine";

const KEY_BOOST = "@volumeplus_boost";

export default function HomeScreen() {
  const { colors } = useVolumeTheme();
  const styles = createStyles(colors);

  const [volume, setVolume] = useState(50);
  const [boost, setBoost] = useState(0);
  const [active, setActive] = useState(false);
  const [maximum, setMaximum] = useState(60);
  const [showVolume, setShowVolume] = useState(true);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  const busyRef = useRef(false);
  const volumeDragging = useRef(false);
  const boostDragging = useRef(false);
  const maximumRef = useRef(60);
  const revisionRef = useRef(0);

  const applyState = useCallback((state: VolumeState) => {
    if (!volumeDragging.current) {
      setVolume(state.volume);
    }

    setActive(state.active);

    if (state.active && !boostDragging.current) {
      setBoost(
        Math.min(state.boost, maximumRef.current)
      );
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      let initialized = false;
      let checking = false;

      setReady(false);

      async function refreshState() {
        const engine = volumeEngine;

        if (
          !engine ||
          !mounted ||
          !initialized ||
          checking ||
          busyRef.current ||
          AppState.currentState !== "active"
        ) {
          return;
        }

        checking = true;

        const revision = revisionRef.current;

        try {
          let state = await engine.getState();

          if (
            !mounted ||
            busyRef.current ||
            revision !== revisionRef.current
          ) {
            return;
          }

          if (
            state.active &&
            state.boost > maximumRef.current
          ) {
            state = await engine.setBoost(
              maximumRef.current
            );
          }

          if (
            mounted &&
            !busyRef.current &&
            revision === revisionRef.current
          ) {
            applyState(state);
          }
        } catch (error) {
          console.warn(error);
        } finally {
          checking = false;
        }
      }

      async function loadSettings() {
        try {
          const entries = await AsyncStorage.multiGet([
            "@volumeplus_limite",
            "@volumeplus_mostrar_volume",
            KEY_BOOST,
          ]);

          if (!mounted) return;

          const savedLimit = Number(entries[0][1]);
          const savedShow = entries[1][1];
          const savedBoost = entries[2][1];

          const newLimit = [20, 30, 40, 60].includes(
            savedLimit
          )
            ? savedLimit
            : 60;

          maximumRef.current = newLimit;

          setMaximum(newLimit);
          setShowVolume(savedShow !== "false");

          setBoost((previous) => {
            const value =
              savedBoost !== null
                ? Number(savedBoost)
                : previous;

            return Math.max(
              0,
              Math.min(
                Number.isFinite(value) ? value : 0,
                newLimit
              )
            );
          });
        } catch (error) {
          console.warn(error);
        }

        if (!mounted) return;

        initialized = true;

        await refreshState();

        if (mounted) {
          setReady(true);
        }
      }

      void loadSettings();

      const interval = setInterval(() => {
        void refreshState();
      }, 1000);

      const subscription = AppState.addEventListener(
        "change",
        (state) => {
          if (state === "active") {
            void refreshState();
          }
        }
      );

      return () => {
        mounted = false;
        clearInterval(interval);
        subscription.remove();
      };
    }, [applyState])
  );

  async function runOperation(
    operation: () => Promise<void>
  ) {
    if (busyRef.current) return;

    busyRef.current = true;
    revisionRef.current++;

    setBusy(true);

    try {
      await operation();
    } catch (error) {
      if (volumeEngine) {
        try {
          applyState(await volumeEngine.getState());
        } catch {
          // Estado nativo indisponível.
        }
      }

      Alert.alert(
        "VolumePlus",
        error instanceof Error
          ? error.message
          : String(error)
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function changeVolume(value: number) {
    volumeDragging.current = false;

    const newVolume = Math.round(value);

    setVolume(newVolume);

    const engine = volumeEngine;

    if (!engine) return;

    await runOperation(async () => {
      const actualVolume = await engine.setVolume(
        newVolume
      );

      setVolume(actualVolume);
    });
  }

  async function changeBoost(value: number) {
    boostDragging.current = false;

    const newBoost = Math.max(
      0,
      Math.min(Math.round(value), maximumRef.current)
    );

    setBoost(newBoost);

    AsyncStorage.setItem(
      KEY_BOOST,
      String(newBoost)
    ).catch(console.warn);

    const engine = volumeEngine;

    if (!engine || !active) return;

    await runOperation(async () => {
      const state = await engine.getState();

      if (state.active) {
        applyState(
          await engine.setBoost(newBoost)
        );
      } else {
        applyState(state);
      }
    });
  }

  async function requestNotificationPermission() {
    if (
      Platform.OS !== "android" ||
      Number(Platform.Version) < 33
    ) {
      return;
    }

    const permission =
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;

    const granted =
      await PermissionsAndroid.check(permission);

    if (!granted) {
      await PermissionsAndroid.request(permission);
    }
  }

  async function toggleBoost() {
    const engine = volumeEngine;

    if (!engine) {
      Alert.alert(
        "VolumePlus",
        "A amplificação real está disponível somente no APK nativo."
      );

      return;
    }

    await runOperation(async () => {
      const currentState = await engine.getState();

      if (currentState.active) {
        applyState(await engine.stopBoost());
        return;
      }

      await requestNotificationPermission();

      const selectedBoost = Math.max(
        0,
        Math.min(
          Math.round(boost),
          maximumRef.current
        )
      );

      const newState = await engine.startBoost(
        selectedBoost
      );

      applyState(newState);
    });
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.logo}>
          <Feather
            name="volume-2"
            size={40}
            color={colors.primary}
          />
        </View>

        <View>
          <Text style={styles.title}>VolumePlus</Text>

          <Text style={styles.subtitle}>
            Amplificador de áudio
          </Text>
        </View>
      </View>

      <View style={styles.content}>
        <View style={styles.arcCard}>
          <VolumeArc
            boost={boost}
            maximum={maximum}
            active={active}
          />
        </View>

        {showVolume && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons
                name="volume-high-outline"
                size={24}
                color={colors.primary}
              />

              <Text style={styles.cardTitle}>
                Volume do celular
              </Text>

              <Text style={styles.value}>
                {volume}%
              </Text>
            </View>

            <Slider
              style={styles.slider}
              minimumValue={0}
              maximumValue={100}
              step={1}
              value={volume}
              disabled={busy || !ready}
              onSlidingStart={() => {
                volumeDragging.current = true;
              }}
              onValueChange={setVolume}
              onSlidingComplete={changeVolume}
              minimumTrackTintColor={colors.primary}
              maximumTrackTintColor={colors.track}
              thumbTintColor={colors.primary}
            />

            <View style={styles.sliderLabels}>
              <Text style={styles.smallText}>0%</Text>
              <Text style={styles.smallText}>100%</Text>
            </View>
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons
              name="pulse-outline"
              size={24}
              color={colors.cyan}
            />

            <Text style={styles.cardTitle}>
              Volume extra
            </Text>

            <Text style={styles.value}>
              +{boost}%
            </Text>
          </View>

          <Slider
            style={styles.slider}
            minimumValue={0}
            maximumValue={maximum}
            step={1}
            value={boost}
            disabled={busy || !ready}
            onSlidingStart={() => {
              boostDragging.current = true;
            }}
            onValueChange={setBoost}
            onSlidingComplete={changeBoost}
            minimumTrackTintColor={colors.cyan}
            maximumTrackTintColor={colors.track}
            thumbTintColor={colors.cyan}
          />

          <View style={styles.sliderLabels}>
            <Text style={styles.smallText}>0%</Text>

            <Text style={styles.smallText}>
              {maximum}%
            </Text>
          </View>
        </View>

        <Pressable
          disabled={busy || !ready}
          onPress={toggleBoost}
          style={[
            styles.powerButton,
            active && styles.powerButtonActive,
          ]}
        >
          <Ionicons
            name="power-outline"
            size={23}
            color={
              active ? colors.primary : "#FFFFFF"
            }
          />

          <Text
            style={[
              styles.powerText,
              active && styles.powerTextActive,
            ]}
          >
            {busy
              ? "Aguarde..."
              : active
                ? "Desativar amplificador"
                : "Ativar amplificador"}
          </Text>
        </Pressable>

        <View style={styles.warning}>
          <Ionicons
            name="information-circle-outline"
            size={19}
            color={colors.muted}
          />

          <Text style={styles.warningText}>
            Use a amplificação com cuidado para
            proteger sua audição e os alto-falantes.
          </Text>
        </View>
      </View>

      <VolumeTabBar active="home" />
    </SafeAreaView>
  );
}

function createStyles(
  colors: ReturnType<typeof useVolumeTheme>["colors"]
) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingTop: 10,
      paddingBottom: 12,
      gap: 12,
    },

    logo: {
      width: 52,
      height: 52,
      alignItems: "center",
      justifyContent: "center",
    },

    title: {
      fontFamily: "Poppins_700Bold",
      fontSize: 25,
      color: colors.text,
    },

    subtitle: {
      fontFamily: "Poppins_400Regular",
      fontSize: 12,
      color: colors.secondary,
    },

    content: {
      flex: 1,
      paddingTop: 5,
      paddingHorizontal: 16,
      paddingBottom: 16,
      gap: 12,
    },

    arcCard: {
      backgroundColor: colors.card,
      borderRadius: 24,
      paddingVertical: 8,
      alignItems: "center",
    },

    card: {
      backgroundColor: colors.card,
      borderRadius: 22,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },

    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },

    cardTitle: {
      flex: 1,
      fontFamily: "Poppins_500Medium",
      fontSize: 14,
      color: colors.text,
    },

    value: {
      fontFamily: "Poppins_600SemiBold",
      fontSize: 18,
      color: colors.primary,
    },

    slider: {
      width: "100%",
      height: 34,
      marginTop: 8,
    },

    sliderLabels: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingHorizontal: 5,
    },

    smallText: {
      fontFamily: "Poppins_400Regular",
      fontSize: 11,
      color: colors.muted,
    },

    powerButton: {
      backgroundColor: "#1767DC",
      minHeight: 54,
      borderRadius: 18,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
    },

    powerButtonActive: {
      backgroundColor: colors.selected,
    },

    powerText: {
      fontFamily: "Poppins_600SemiBold",
      fontSize: 15,
      color: "#FFFFFF",
    },

    powerTextActive: {
      color: colors.primary,
    },

    warning: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 8,
      gap: 8,
    },

    warningText: {
      flex: 1,
      fontFamily: "Poppins_400Regular",
      fontSize: 10,
      color: colors.muted,
    },
  });
}