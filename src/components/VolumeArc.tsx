import { useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Defs, LinearGradient, Stop, Path } from "react-native-svg";

import Animated, {
  useSharedValue,
  useAnimatedProps,
  withTiming,
} from "react-native-reanimated";

import { useVolumeTheme } from "../context/VolumeTheme";

const AnimatedPath = Animated.createAnimatedComponent(Path);

const RADIUS = 96;
const ARC_LENGTH = Math.PI * RADIUS * 1.5;
const ARC_PATH =
  "M 62.12 167.88 A 96 96 0 1 1 197.88 167.88";

type Props = {
  boost: number;
  maximum?: number;
  active: boolean;
};

export default function VolumeArc({
  boost,
  maximum = 60,
  active,
}: Props) {
  const { colors } = useVolumeTheme();
  const styles = createStyles(colors);
  const progress = useSharedValue(0);

  const percentage = active
    ? Math.max(0, Math.min(boost, maximum))
    : 0;

  useEffect(() => {
    progress.value = withTiming(
      percentage / Math.max(1, maximum),
      { duration: 250 }
    );
  }, [percentage, maximum, progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: ARC_LENGTH * (1 - progress.value),
    opacity: progress.value > 0.001 ? 1 : 0,
  }));

  return (
    <View style={styles.container}>
      <Svg width="100%" height="100%" viewBox="0 0 260 200">
        <Defs>
          <LinearGradient
            id="volumeGradient"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="0%"
          >
            <Stop offset="0%" stopColor="#1767DC" />
            <Stop offset="30%" stopColor="#009AF4" />
            <Stop offset="55%" stopColor="#00C9DB" />
            <Stop offset="75%" stopColor="#F4CD45" />
            <Stop offset="100%" stopColor="#FF8C32" />
          </LinearGradient>
        </Defs>

        <Path
          d={ARC_PATH}
          fill="none"
          stroke={colors.track}
          strokeWidth={18}
          strokeLinecap="round"
        />

        <AnimatedPath
          d={ARC_PATH}
          fill="none"
          stroke="url(#volumeGradient)"
          strokeWidth={18}
          strokeLinecap="round"
          strokeDasharray={[ARC_LENGTH, ARC_LENGTH]}
          animatedProps={animatedProps}
        />
      </Svg>

      <View pointerEvents="none" style={styles.center}>
        <Text style={styles.percentage}>+{percentage}%</Text>
        <Text style={styles.label}>VOLUME EXTRA</Text>
        <Text style={[styles.status, active && styles.active]}>
          {active ? "Amplificador ativo" : "Desativado"}
        </Text>
      </View>
    </View>
  );
}

function createStyles(
  colors: ReturnType<typeof useVolumeTheme>["colors"]
) {
  return StyleSheet.create({
    container: {
      width: "100%",
      maxWidth: 280,
      aspectRatio: 260 / 200,
      alignSelf: "center",
    },
    center: {
      position: "absolute",
      top: "32%",
      left: 0,
      right: 0,
      alignItems: "center",
    },
    percentage: {
      fontFamily: "Poppins_700Bold",
      fontSize: 44,
      color: colors.text,
      lineHeight: 56,
    },
    label: {
      fontFamily: "Poppins_500Medium",
      fontSize: 12,
      letterSpacing: 1.2,
      color: colors.secondary,
    },
    status: {
      fontFamily: "Poppins_500Medium",
      fontSize: 12,
      color: colors.muted,
      marginTop: 8,
    },
    active: {
      color: colors.success,
    },
  });
}
