import {
  View,
  Text,
  Pressable,
  StyleSheet,
} from "react-native";

import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { router } from "expo-router";

import { useVolumeTheme } from "../context/VolumeTheme";

type Props = {
  active: "home" | "equalizer" | "settings";
};

export default function VolumeTabBar({ active }: Props) {
  const { colors } = useVolumeTheme();
  const styles = createStyles(colors);

  return (
    <View style={styles.container}>
      <Pressable
        style={styles.tab}
        onPress={() => {
          if (active !== "home") {
            router.navigate("/");
          }
        }}
        accessibilityRole="tab"
        accessibilityState={{
          selected: active === "home",
        }}
      >
        <Ionicons
          name="grid"
          size={25}
          color={
            active === "home"
              ? colors.primary
              : colors.muted
          }
        />

        <Text
          style={[
            styles.label,
            active === "home" && styles.activeLabel,
          ]}
        >
          Início
        </Text>
      </Pressable>

      <Pressable
        style={styles.tab}
        onPress={() => {
          if (active !== "equalizer") {
            router.navigate("/equalizer");
          }
        }}
        accessibilityRole="tab"
        accessibilityState={{
          selected: active === "equalizer",
        }}
      >
        <MaterialCommunityIcons
          name="equalizer"
          size={27}
          color={
            active === "equalizer"
              ? colors.primary
              : colors.muted
          }
        />

        <Text
          style={[
            styles.label,
            active === "equalizer" &&
              styles.activeLabel,
          ]}
        >
          Equalizador
        </Text>
      </Pressable>

      <Pressable
        style={styles.tab}
        onPress={() => {
          if (active !== "settings") {
            router.navigate("/explore");
          }
        }}
        accessibilityRole="tab"
        accessibilityState={{
          selected: active === "settings",
        }}
      >
        <Ionicons
          name="options-outline"
          size={25}
          color={
            active === "settings"
              ? colors.primary
              : colors.muted
          }
        />

        <Text
          style={[
            styles.label,
            active === "settings" &&
              styles.activeLabel,
          ]}
        >
          Ajustes
        </Text>
      </Pressable>
    </View>
  );
}

function createStyles(
  colors: ReturnType<typeof useVolumeTheme>["colors"]
) {
  return StyleSheet.create({
    container: {
      width: "100%",
      height: 54,
      flexShrink: 0,
      flexDirection: "row",
      flexWrap: "nowrap",
      alignItems: "center",
      justifyContent: "space-around",
      backgroundColor: "transparent",
    },

    tab: {
      flex: 1,
      height: "100%",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 2,
    },

    label: {
      fontFamily: "Poppins_500Medium",
      fontSize: 11,
      color: colors.muted,
    },

    activeLabel: {
      fontFamily: "Poppins_600SemiBold",
      color: colors.primary,
    },
  });
}