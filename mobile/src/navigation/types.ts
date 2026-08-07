import type { CompositeScreenProps } from "@react-navigation/native";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

export type AuthStackParamList = {
  Login: undefined;
  Signup: undefined;
};

export type RiderTabParamList = {
  RiderHome: undefined;
  RiderHistory: undefined;
  RiderProfile: undefined;
};

export type RiderStackParamList = {
  RiderTabs: undefined;
  RideTracking: { rideId: string };
  RateDriver: { rideId: string };
};

export type RiderTabScreenProps<T extends keyof RiderTabParamList> = CompositeScreenProps<
  BottomTabScreenProps<RiderTabParamList, T>,
  NativeStackScreenProps<RiderStackParamList>
>;

export type DriverTabParamList = {
  DriverHome: undefined;
  DriverHistory: undefined;
  DriverProfile: undefined;
};

export type DriverStackParamList = {
  DriverTabs: undefined;
  ActiveTrip: { rideId: string };
};

export type DriverTabScreenProps<T extends keyof DriverTabParamList> = CompositeScreenProps<
  BottomTabScreenProps<DriverTabParamList, T>,
  NativeStackScreenProps<DriverStackParamList>
>;
