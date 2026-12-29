import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

export type VolumeState = {
  volume: number;
  active: boolean;
  boost: number;
};

type NativeVolumeEngine = {
  getVolume(): Promise<number>;

  setVolume(value: number): Promise<number>;

  getState(): Promise<VolumeState>;

  startBoost(value: number): Promise<VolumeState>;

  setBoost(value: number): Promise<VolumeState>;

  stopBoost(): Promise<VolumeState>;
};

export const volumeEngine =
  Platform.OS === "android"
    ? requireOptionalNativeModule<NativeVolumeEngine>(
        "VolumeEngine"
      )
    : null;

export const isNativeAvailable = volumeEngine !== null;