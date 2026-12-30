import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

export type VolumeState = {
  volume: number;
  active: boolean;
  boost: number;
  equalizerActive: boolean;
  bands: number[];
};

type NativeVolumeEngine = {
  getVolume(): Promise<number>;

  setVolume(value: number): Promise<number>;

  getState(): Promise<VolumeState>;

  startBoost(value: number): Promise<VolumeState>;

  setBoost(value: number): Promise<VolumeState>;

  stopBoost(): Promise<VolumeState>;

  setEqualizer(
    enabled: boolean,
    bands: number[]
  ): Promise<VolumeState>;

  stopAll(): Promise<VolumeState>;
};

export const volumeEngine =
  Platform.OS === "android"
    ? requireOptionalNativeModule<NativeVolumeEngine>(
        "VolumeEngine"
      )
    : null;

export const isNativeAvailable =
  volumeEngine !== null;

export const isEqualizerAvailable =
  typeof volumeEngine?.setEqualizer === "function";