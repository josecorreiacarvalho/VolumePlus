import { useEffect, useState, useRef } from "react";
import {
  Alert,
  Image,
  View,
  Text,
  StyleSheet,
  Pressable,
  Switch,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";

import VolumeTabBar from "../components/VolumeTabBar";
import { useVolumeTheme } from "../context/VolumeTheme";
import { volumeEngine } from "../lib/volumeEngine";

const KEY_LIMIT = "@volumeplus_limite";
const KEY_SHOW_VOLUME = "@volumeplus_mostrar_volume";

export default function SettingsScreen() {
  const { colors, mode, setMode } = useVolumeTheme();
  const styles = createStyles(colors);
  const changingLimit = useRef(false);

  const [limit, setLimit] = useState(60);
  const [showVolume, setShowVolume] = useState(true);

  useEffect(() => {
    async function loadSettings() {
      try {
        const savedLimit = await AsyncStorage.getItem(KEY_LIMIT);
        const savedShow = await AsyncStorage.getItem(KEY_SHOW_VOLUME);

        if (
          savedLimit !== null &&
          [20, 30, 40, 60].includes(Number(savedLimit))
        ) {
          setLimit(Number(savedLimit));
        }

        if (savedShow !== null) {
          setShowVolume(savedShow === "true");
        }
      } catch (error) {
        console.warn(error);
      }
    }

    void loadSettings();
  }, []);

  async function changeLimit(value: number) {
    if (changingLimit.current) return;

    changingLimit.current = true;

    try {
      if (volumeEngine) {
        const state = await volumeEngine.getState();

        if (state.active && state.boost > value) {
          await volumeEngine.setBoost(value);
        }
      }

      const savedBoost = await AsyncStorage.getItem("@volumeplus_boost");

      const entries: [string, string][] = [[KEY_LIMIT, String(value)]];

      if (savedBoost !== null) {
        const boost = Number(savedBoost);

        if (Number.isFinite(boost)) {
          entries.push([
            "@volumeplus_boost",
            String(Math.max(0, Math.min(boost, value))),
          ]);
        }
      }

      await AsyncStorage.multiSet(entries);

      setLimit(value);
    } catch {
      Alert.alert(
        "VolumePlus",
        "Não foi possível alterar o limite de amplificação.",
      );
    } finally {
      changingLimit.current = false;
    }
  }

  async function changeShowVolume(value: boolean) {
    setShowVolume(value);

    await AsyncStorage.setItem(KEY_SHOW_VOLUME, String(value)).catch(
      console.warn,
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Ajustes</Text>
        <Text style={styles.subtitle}>Personalize o VolumePlus</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.iconBox}>
              <Ionicons
                name="color-palette-outline"
                size={23}
                color={colors.primary}
              />
            </View>

            <View style={styles.textContainer}>
              <Text style={styles.cardTitle}>Aparência</Text>
              <Text style={styles.description}>
                Escolha o tema do aplicativo
              </Text>
            </View>
          </View>

          <View style={styles.options}>
            <Pressable
              onPress={() => setMode("claro")}
              style={[styles.option, mode === "claro" && styles.optionSelected]}
            >
              <Ionicons
                name="sunny-outline"
                size={19}
                color={mode === "claro" ? colors.primary : colors.muted}
              />

              <Text
                style={[
                  styles.optionText,
                  mode === "claro" && styles.optionTextSelected,
                ]}
              >
                Claro
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setMode("escuro")}
              style={[
                styles.option,
                mode === "escuro" && styles.optionSelected,
              ]}
            >
              <Ionicons
                name="moon-outline"
                size={19}
                color={mode === "escuro" ? colors.primary : colors.muted}
              />

              <Text
                style={[
                  styles.optionText,
                  mode === "escuro" && styles.optionTextSelected,
                ]}
              >
                Escuro
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.iconBox}>
              <Ionicons
                name="speedometer-outline"
                size={23}
                color={colors.primary}
              />
            </View>

            <View style={styles.textContainer}>
              <Text style={styles.cardTitle}>Limite de amplificação</Text>

              <Text style={styles.description}>
                Defina o volume extra máximo
              </Text>
            </View>
          </View>

          <View style={styles.options}>
            {[20, 30, 40, 60].map((value) => (
              <Pressable
                key={value}
                onPress={() => changeLimit(value)}
                style={[
                  styles.option,
                  limit === value && styles.optionSelected,
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    limit === value && styles.optionTextSelected,
                  ]}
                >
                  {value}%
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.iconBox}>
              <Ionicons
                name="volume-high-outline"
                size={23}
                color={colors.primary}
              />
            </View>

            <View style={styles.textContainer}>
              <Text style={styles.cardTitle}>Volume normal</Text>

              <Text style={styles.description}>
                Mostrar controle na tela inicial
              </Text>
            </View>

            <Switch
              value={showVolume}
              onValueChange={changeShowVolume}
              trackColor={{
                false: colors.track,
                true: colors.selected,
              }}
              thumbColor={showVolume ? colors.primary : colors.muted}
            />
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.iconBox}>
              <Ionicons
                name="shield-checkmark-outline"
                size={23}
                color={colors.primary}
              />
            </View>

            <View style={styles.textContainer}>
              <Text style={styles.cardTitle}>Proteção de áudio</Text>

              <Text style={styles.description}>
                Evite amplificação excessiva
              </Text>
            </View>
          </View>

          <Text style={styles.warning}>
            O volume excessivo pode causar distorção, danos aos alto-falantes e
            à audição.
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.iconBox}>
              <Ionicons
                name="information-circle-outline"
                size={23}
                color={colors.primary}
              />
            </View>

            <View style={styles.textContainer}>
              <Text style={styles.cardTitle}>Sobre o VolumePlus</Text>
              <Text style={styles.description}>Versão 1.0.0</Text>
            </View>
          </View>
        </View>

        <View style={styles.developerCard}>
          <View style={styles.developerInfo}>
            <Text style={styles.developerLabel}>Desenvolvido por</Text>
            <Text style={styles.developerName}>José Correia Carvalho</Text>
            <Text style={styles.developerRole}>Desenvolvedor</Text>
            <Image
              source={require("../../assets/images/rubrica-dark.png")}
              style={styles.signature}
              resizeMode="contain"
            />
          </View>

          <Image
            source={require("../../assets/images/foto-jose.png")}
            style={styles.developerPhoto}
            resizeMode="cover"
          />
        </View>
      </View>

      <VolumeTabBar active="settings" />
    </SafeAreaView>
  );
}

function createStyles(colors: ReturnType<typeof useVolumeTheme>["colors"]) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    header: {
      paddingHorizontal: 22,
      paddingTop: 22,
      paddingBottom: 10,
    },

    title: {
      fontFamily: "Poppins_700Bold",
      fontSize: 28,
      color: colors.text,
    },

    subtitle: {
      fontFamily: "Poppins_400Regular",
      fontSize: 12,
      color: colors.secondary,
    },

    content: {
      flex: 1,
      paddingTop: 0,
      paddingHorizontal: 16,
      paddingBottom: 8,
      gap: 8,
    },

    card: {
      backgroundColor: colors.card,
      borderRadius: 22,
      padding: 10,
    },

    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },

    iconBox: {
      width: 42,
      height: 42,
      borderRadius: 14,
      backgroundColor: colors.selected,
      alignItems: "center",
      justifyContent: "center",
    },

    textContainer: {
      flex: 1,
    },

    cardTitle: {
      fontFamily: "Poppins_600SemiBold",
      fontSize: 14,
      color: colors.text,
    },

    description: {
      fontFamily: "Poppins_400Regular",
      fontSize: 11,
      color: colors.secondary,
      marginTop: 2,
    },

    options: {
      flexDirection: "row",
      gap: 8,
      marginTop: 8,
    },

    option: {
      flex: 1,
      minHeight: 38,
      backgroundColor: colors.background,
      borderRadius: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
    },

    optionSelected: {
      backgroundColor: colors.selected,
      borderWidth: 1,
      borderColor: colors.primary,
    },

    optionText: {
      fontFamily: "Poppins_500Medium",
      fontSize: 13,
      color: colors.secondary,
    },

    optionTextSelected: {
      color: colors.primary,
    },

    warning: {
      fontFamily: "Poppins_400Regular",
      fontSize: 11,
      color: colors.secondary,
      marginTop: 10,
      lineHeight: 18,
    },

    developerCard: {
      backgroundColor: colors.card,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 10,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },

    developerInfo: {
      flex: 1,
      alignItems: "flex-start",
    },

    developerLabel: {
      fontFamily: "Poppins_400Regular",
      fontSize: 13,
      color: colors.secondary,
    },

    developerName: {
      fontFamily: "Poppins_600SemiBold",
      fontSize: 17,
      color: colors.text,
      marginTop: 4,
    },

    developerRole: {
      fontFamily: "Poppins_400Regular",
      fontSize: 13,
      color: colors.secondary,
      marginTop: 4,
    },

    developerPhoto: {
      width: 90,
      height: 120,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },

    signature: {
      width: 150,
      maxWidth: "100%",
      height: 45,
      marginTop: 8,
      tintColor: colors.text,
    },
  });
}
