import { useCallback, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Switch,
  PanResponder,
  ScrollView,
  Alert,
  AppState,
  Platform,
  PermissionsAndroid,
} from "react-native";

import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import Feather from "@expo/vector-icons/Feather";
import AsyncStorage from "@react-native-async-storage/async-storage";

import VolumeTabBar from "../components/VolumeTabBar";
import { useVolumeTheme } from "../context/VolumeTheme";

import {
  volumeEngine,
  isEqualizerAvailable,
} from "../lib/volumeEngine";

const STORAGE_KEY = "@volumeplus_equalizer";

const FREQUENCIES = [
  "32", "64", "125", "250", "500",
  "1K", "2K", "4K", "8K", "16K",
];

const PRESETS = {
  Normal:        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  Rock:          [4, 5, 3, 0, -2, -1, 2, 4, 5, 4],
  MPB:           [1, 2, 2, 1, 2, 3, 2, 1, 0, 1],
  Pop:           [-1, 2, 3, 4, 3, 1, 0, -1, -1, 0],
  Sertanejo:     [2, 4, 3, 1, 0, 2, 3, 2, 1, 1],
  Samba:         [3, 4, 2, 1, 2, 2, 1, 3, 3, 2],
  Jazz:          [3, 4, 2, 1, -1, -1, 1, 3, 4, 3],
  "Eletrônica":  [5, 5, 3, 0, -2, 0, 2, 3, 4, 5],
  "Clássica":    [3, 2, 1, 0, 0, 0, 1, 2, 3, 3],
  "Bass Boost":  [6, 7, 5, 3, 1, 0, 0, 0, 0, 0],
  Vocal:         [-3, -2, -1, 1, 3, 4, 4, 2, 0, -1],
  Personalizado: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
} as const;

type PresetName = keyof typeof PRESETS;

const PROFILE_NAMES = Object.keys(
  PRESETS
) as PresetName[];

type Selection = {
  preset: PresetName;
  bands: number[];
  customBands: number[];
};

const DEFAULT_SELECTION: Selection = {
  preset: "Normal",
  bands: [...PRESETS.Normal],
  customBands: [...PRESETS.Normal],
};

type Colors =
  ReturnType<typeof useVolumeTheme>["colors"];

function isValidBands(
  values: unknown
): values is number[] {
  return (
    Array.isArray(values) &&
    values.length === 10 &&
    values.every(
      (value) =>
        typeof value === "number" &&
        Number.isFinite(value) &&
        value >= -10 &&
        value <= 10
    )
  );
}

function sameBands(
  first: readonly number[],
  second: readonly number[]
) {
  return (
    first.length === second.length &&
    first.every(
      (value, index) => value === second[index]
    )
  );
}

type BandSliderProps = {
  frequency: string;
  value: number;
  height: number;
  disabled: boolean;
  colors: Colors;
  onPreview: (value: number) => void;
  onCommit: (value: number) => void;
  onCancel: () => void;
};

function BandSlider(props: BandSliderProps) {
  const current = useRef(props);
  current.current = props;

  const startY = useRef(0);
  const latestValue = useRef(props.value);

  function updateFromPosition(y: number) {
    const trackHeight = current.current.height - 16;

    const position = Math.max(
      0,
      Math.min(y - 8, trackHeight)
    );

    const nextValue = Math.round(
      10 - (position / trackHeight) * 20
    );

    latestValue.current = nextValue;

    current.current.onPreview(nextValue);
  }

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () =>
        !current.current.disabled,

      onMoveShouldSetPanResponder: () =>
        !current.current.disabled,

      onPanResponderGrant: (event) => {
        startY.current = event.nativeEvent.locationY;

        updateFromPosition(startY.current);
      },

      onPanResponderMove: (_, gesture) => {
        updateFromPosition(
          startY.current + gesture.dy
        );
      },

      onPanResponderRelease: () => {
        current.current.onCommit(
          latestValue.current
        );
      },

      onPanResponderTerminationRequest: () => false,

      onPanResponderTerminate: () => {
        current.current.onCancel();
      },
    })
  ).current;

  const trackHeight = props.height - 16;

  const position =
    8 + ((10 - props.value) / 20) * trackHeight;

  const middle = props.height / 2;

  return (
    <View style={bandStyles.column}>
      <Text
        style={[
          bandStyles.value,
          { color: props.colors.primary },
        ]}
      >
        {props.value > 0 ? "+" : ""}
        {props.value}
      </Text>

      <View
        {...responder.panHandlers}
        style={[
          bandStyles.trackArea,
          { height: props.height },
        ]}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`${props.frequency} hertz`}
        accessibilityValue={{
          min: -10,
          max: 10,
          now: props.value,
          text: `${props.value} decibéis`,
        }}
        accessibilityState={{
          disabled: props.disabled,
        }}
        accessibilityActions={[
          { name: "increment" },
          { name: "decrement" },
        ]}
        onAccessibilityAction={(event) => {
          if (props.disabled) return;

          const change =
            event.nativeEvent.actionName === "increment"
              ? 1
              : -1;

          const next = Math.max(
            -10,
            Math.min(10, props.value + change)
          );

          props.onPreview(next);
          props.onCommit(next);
        }}
      >
        <View
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        >
          <View
            style={[
              bandStyles.track,
              {
                top: 8,
                height: trackHeight,
                backgroundColor: props.colors.track,
              },
            ]}
          />

          <View
            style={[
              bandStyles.zeroLine,
              {
                top: middle,
                backgroundColor: props.colors.muted,
              },
            ]}
          />

          <View
            style={[
              bandStyles.activeTrack,
              {
                top: Math.min(position, middle),
                height: Math.abs(position - middle),
                backgroundColor: props.colors.cyan,
              },
            ]}
          />

          <View
            style={[
              bandStyles.thumb,
              {
                top: position - 7,
                backgroundColor: props.colors.primary,
              },
            ]}
          />
        </View>
      </View>

      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          bandStyles.frequency,
          { color: props.colors.secondary },
        ]}
      >
        {props.frequency}
      </Text>
    </View>
  );
}

export default function EqualizerScreen() {
  const { colors } = useVolumeTheme();
  const styles = createStyles(colors);

  const [selection, setSelection] =
    useState<Selection>(DEFAULT_SELECTION);

  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [availableHeight, setAvailableHeight] =
    useState(0);

  const selectionRef = useRef(selection);
  const confirmedRef = useRef(selection);

  const enabledRef = useRef(false);
  const busyRef = useRef(false);
  const revisionRef = useRef(0);

  const trackHeight = Math.max(
    110,
    Math.min(
      195,
      availableHeight > 0
        ? availableHeight - 430
        : 170
    )
  );

  const updateSelection = useCallback(
    (next: Selection) => {
      selectionRef.current = next;
      setSelection(next);
    },
    []
  );

  const updateEnabled = useCallback(
    (value: boolean) => {
      enabledRef.current = value;
      setEnabled(value);
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      let initialized = false;
      let checking = false;

      setReady(false);

      async function refreshState() {
        if (
          !mounted ||
          !initialized ||
          !volumeEngine ||
          checking ||
          busyRef.current ||
          AppState.currentState !== "active"
        ) {
          return;
        }

        checking = true;

        const revision = revisionRef.current;

        try {
          const state = await volumeEngine.getState();

          if (
            mounted &&
            !busyRef.current &&
            revision === revisionRef.current
          ) {
            updateEnabled(
              state.equalizerActive === true
            );
          }
        } catch (error) {
          console.warn(error);
        } finally {
          checking = false;
        }
      }

      async function loadSettings() {
        let next = DEFAULT_SELECTION;

        try {
          const saved =
            await AsyncStorage.getItem(STORAGE_KEY);

          if (saved) {
            const parsed = JSON.parse(saved);

            if (
              PROFILE_NAMES.includes(parsed.preset) &&
              isValidBands(parsed.bands) &&
              isValidBands(parsed.customBands)
            ) {
              next = {
                preset: parsed.preset,
                bands: parsed.bands,
                customBands: parsed.customBands,
              };
            }
          }
        } catch (error) {
          console.warn(error);
        }

        try {
          if (volumeEngine) {
            const state =
              await volumeEngine.getState();

            if (!mounted) return;

            updateEnabled(
              state.equalizerActive === true
            );

            if (
              state.equalizerActive &&
              isValidBands(state.bands) &&
              !sameBands(next.bands, state.bands)
            ) {
              const matchingPreset =
                PROFILE_NAMES.find(
                  (name) =>
                    name !== "Personalizado" &&
                    sameBands(
                      PRESETS[name],
                      state.bands
                    )
                );

              next = {
                preset:
                  matchingPreset ?? "Personalizado",
                bands: [...state.bands],
                customBands: matchingPreset
                  ? next.customBands
                  : [...state.bands],
              };
            }
          }
        } catch (error) {
          console.warn(error);
        }

        if (!mounted) return;

        confirmedRef.current = next;

        updateSelection(next);

        initialized = true;

        setReady(true);
      }

      void loadSettings();

      const interval = setInterval(() => {
        void refreshState();
      }, 1000);

      const subscription =
        AppState.addEventListener(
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
    }, [updateSelection, updateEnabled])
  );

  async function saveSelection(
    next: Selection
  ) {
    try {
      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(next)
      );
    } catch (error) {
      console.warn(error);
    }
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

    if (!(await PermissionsAndroid.check(permission))) {
      await PermissionsAndroid.request(permission);
    }
  }

  async function refreshNativeStatus() {
    if (!volumeEngine) return;

    try {
      const state = await volumeEngine.getState();

      updateEnabled(state.equalizerActive === true);
    } catch {
      updateEnabled(false);
    }
  }

  async function commitSelection(
    next: Selection
  ) {
    if (busyRef.current || !ready) {
      updateSelection(confirmedRef.current);
      return;
    }

    busyRef.current = true;
    revisionRef.current++;
    setBusy(true);

    try {
      if (enabledRef.current) {
        if (!volumeEngine || !isEqualizerAvailable) {
          throw new Error(
            "Equalizador nativo indisponível."
          );
        }

        const currentState =
          await volumeEngine.getState();

        updateEnabled(
          currentState.equalizerActive === true
        );

        if (currentState.equalizerActive) {
          const state =
            await volumeEngine.setEqualizer(
              true,
              next.bands
            );

          updateEnabled(
            state.equalizerActive === true
          );

          if (!state.equalizerActive) {
            throw new Error(
              "Não foi possível aplicar a equalização."
            );
          }
        }
      }

      confirmedRef.current = next;

      updateSelection(next);

      await saveSelection(next);
    } catch (error) {
      updateSelection(confirmedRef.current);

      await refreshNativeStatus();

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

  async function toggleEqualizer(
    nextEnabled: boolean
  ) {
    if (busyRef.current || !ready) return;

    if (!volumeEngine || !isEqualizerAvailable) {
      Alert.alert(
        "VolumePlus",
        "O equalizador real está disponível no novo APK nativo."
      );

      return;
    }

    busyRef.current = true;
    revisionRef.current++;
    setBusy(true);

    try {
      if (nextEnabled) {
        await requestNotificationPermission();
      }

      const state =
        await volumeEngine.setEqualizer(
          nextEnabled,
          selectionRef.current.bands
        );

      updateEnabled(
        state.equalizerActive === true
      );

      if (
        nextEnabled &&
        !state.equalizerActive
      ) {
        throw new Error(
          "Não foi possível ativar o equalizador."
        );
      }
    } catch (error) {
      await refreshNativeStatus();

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

  function selectPreset(preset: PresetName) {
    const previous = selectionRef.current;

    const bands =
      preset === "Personalizado"
        ? [...previous.customBands]
        : [...PRESETS[preset]];

    void commitSelection({
      preset,
      bands,
      customBands: [...previous.customBands],
    });
  }

  function previewBand(
    index: number,
    value: number
  ) {
    const bands = [
      ...selectionRef.current.bands,
    ];

    bands[index] = value;

    updateSelection({
      preset: "Personalizado",
      bands,
      customBands: [...bands],
    });
  }

  function commitBand(
    index: number,
    value: number
  ) {
    const bands = [
      ...selectionRef.current.bands,
    ];

    bands[index] = value;

    void commitSelection({
      preset: "Personalizado",
      bands,
      customBands: [...bands],
    });
  }

  function resetEqualizer() {
    void commitSelection({
      preset: "Normal",
      bands: [...PRESETS.Normal],
      customBands: [...PRESETS.Normal],
    });
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <MaterialCommunityIcons
          name="equalizer"
          size={38}
          color={colors.primary}
        />

        <View style={styles.headerText}>
          <Text style={styles.title}>
            Equalizador
          </Text>

          <Text style={styles.subtitle}>
            {enabled
              ? "Equalizador ativo"
              : "Equalizador desativado"}
          </Text>
        </View>

        <Switch
          value={enabled}
          disabled={busy || !ready}
          onValueChange={toggleEqualizer}
          trackColor={{
            false: colors.track,
            true: colors.selected,
          }}
          thumbColor={
            enabled ? colors.primary : colors.muted
          }
          accessibilityLabel="Ativar equalizador"
        />
      </View>

      <View
        style={styles.body}
        onLayout={(event) => {
          setAvailableHeight(
            event.nativeEvent.layout.height
          );
        }}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={styles.equalizerCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>
                10 bandas
              </Text>

              <Text style={styles.range}>
                ±10 dB
              </Text>
            </View>

            <View style={styles.bandsRow}>
              <View
                style={[
                  styles.scale,
                  { height: trackHeight + 40 },
                ]}
              >
                <Text style={styles.scaleText}>
                  +10
                </Text>

                <Text style={styles.scaleText}>
                  0
                </Text>

                <Text style={styles.scaleText}>
                  −10
                </Text>
              </View>

              {FREQUENCIES.map(
                (frequency, index) => (
                  <BandSlider
                    key={frequency}
                    frequency={frequency}
                    value={selection.bands[index]}
                    height={trackHeight}
                    colors={colors}
                    disabled={busy || !ready}
                    onPreview={(value) =>
                      previewBand(index, value)
                    }
                    onCommit={(value) =>
                      commitBand(index, value)
                    }
                    onCancel={() =>
                      updateSelection(
                        confirmedRef.current
                      )
                    }
                  />
                )
              )}
            </View>

            <View style={styles.frequencyGroups}>
              <Text style={styles.groupText}>
                Graves
              </Text>

              <Text style={styles.groupText}>
                Médios
              </Text>

              <Text style={styles.groupText}>
                Agudos
              </Text>
            </View>
          </View>

          <View style={styles.presetsCard}>
            <Text style={styles.cardTitle}>
              Perfis musicais
            </Text>

            <View style={styles.presetsGrid}>
              {PROFILE_NAMES.map((name) => {
                const selected =
                  selection.preset === name;

                return (
                  <Pressable
                    key={name}
                    disabled={busy || !ready}
                    onPress={() => selectPreset(name)}
                    accessibilityRole="button"
                    accessibilityState={{
                      selected,
                    }}
                    style={[
                      styles.preset,
                      selected && styles.presetActive,
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={[
                        styles.presetText,
                        selected &&
                          styles.presetTextActive,
                      ]}
                    >
                      {name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              style={styles.resetButton}
              disabled={busy || !ready}
              onPress={resetEqualizer}
              accessibilityRole="button"
            >
              <Feather
                name="rotate-ccw"
                size={18}
                color="#FFFFFF"
              />

              <Text style={styles.resetText}>
                Restaurar equalizador
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>

      <VolumeTabBar active="equalizer" />
    </SafeAreaView>
  );
}

const bandStyles = StyleSheet.create({
  column: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    gap: 5,
  },

  value: {
    fontFamily: "Poppins_500Medium",
    fontSize: 10,
    height: 18,
  },

  frequency: {
    fontFamily: "Poppins_500Medium",
    fontSize: 9,
    textAlign: "center",
    height: 17,
  },

  trackArea: {
    width: "100%",
    position: "relative",
  },

  track: {
    position: "absolute",
    width: 3,
    left: "50%",
    marginLeft: -1.5,
    borderRadius: 2,
  },

  zeroLine: {
    position: "absolute",
    width: "100%",
    height: 1,
    opacity: 0.3,
  },

  activeTrack: {
    position: "absolute",
    width: 3,
    left: "50%",
    marginLeft: -1.5,
    borderRadius: 2,
  },

  thumb: {
    position: "absolute",
    width: 14,
    height: 14,
    left: "50%",
    marginLeft: -7,
    borderRadius: 7,
  },
});

function createStyles(colors: Colors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 20,
      paddingTop: 10,
      paddingBottom: 14,
    },

    headerText: {
      flex: 1,
    },

    title: {
      fontFamily: "Poppins_700Bold",
      fontSize: 24,
      color: colors.text,
    },

    subtitle: {
      fontFamily: "Poppins_400Regular",
      fontSize: 11,
      color: colors.secondary,
    },

    body: {
      flex: 1,
    },

    scroll: {
      flex: 1,
    },

    content: {
      flexGrow: 1,
      paddingHorizontal: 16,
      paddingTop: 5,
      paddingBottom: 10,
      gap: 12,
    },

    equalizerCard: {
      backgroundColor: colors.card,
      borderRadius: 24,
      padding: 12,
      gap: 10,
    },

    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },

    cardTitle: {
      fontFamily: "Poppins_600SemiBold",
      fontSize: 15,
      color: colors.text,
    },

    range: {
      fontFamily: "Poppins_500Medium",
      fontSize: 11,
      color: colors.secondary,
    },

    bandsRow: {
      flexDirection: "row",
      alignItems: "flex-start",
    },

    scale: {
      width: 23,
      paddingTop: 23,
      paddingBottom: 23,
      justifyContent: "space-between",
    },

    scaleText: {
      fontFamily: "Poppins_400Regular",
      fontSize: 9,
      color: colors.muted,
    },

    frequencyGroups: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingLeft: 23,
      paddingHorizontal: 5,
    },

    groupText: {
      fontFamily: "Poppins_400Regular",
      fontSize: 10,
      color: colors.secondary,
    },

    presetsCard: {
      flexGrow: 1,
      backgroundColor: colors.card,
      borderRadius: 24,
      padding: 12,
      gap: 12,
    },

    presetsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      rowGap: 8,
    },

    preset: {
      width: "32%",
      minHeight: 42,
      paddingHorizontal: 4,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 12,
      borderWidth: 1,
      borderColor: "transparent",
      backgroundColor: colors.background,
    },

    presetActive: {
      backgroundColor: colors.selected,
      borderColor: colors.primary,
    },

    presetText: {
      fontFamily: "Poppins_500Medium",
      fontSize: 11,
      textAlign: "center",
      color: colors.text,
    },

    presetTextActive: {
      fontFamily: "Poppins_600SemiBold",
      color: colors.primary,
    },

    resetButton: {
      minHeight: 44,
      marginTop: "auto",
      borderRadius: 14,
      backgroundColor: "#1767DC",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },

    resetText: {
      fontFamily: "Poppins_600SemiBold",
      fontSize: 12,
      color: "#FFFFFF",
    },
  });
}