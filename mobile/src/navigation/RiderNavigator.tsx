import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import RiderHomeScreen from "../screens/rider/RiderHomeScreen";
import RiderHistoryScreen from "../screens/rider/RiderHistoryScreen";
import ProfileScreen from "../screens/shared/ProfileScreen";
import RideTrackingScreen from "../screens/rider/RideTrackingScreen";
import RateDriverScreen from "../screens/rider/RateDriverScreen";
import type { RiderStackParamList, RiderTabParamList } from "./types";

const Tab = createBottomTabNavigator<RiderTabParamList>();
const Stack = createNativeStackNavigator<RiderStackParamList>();

function RiderTabs() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: false, tabBarActiveTintColor: "#111" }}>
      <Tab.Screen
        name="RiderHome"
        component={RiderHomeScreen}
        options={{ title: "Ride", tabBarIcon: ({ color, size }) => <Ionicons name="car" color={color} size={size} /> }}
      />
      <Tab.Screen
        name="RiderHistory"
        component={RiderHistoryScreen}
        options={{
          title: "History",
          tabBarIcon: ({ color, size }) => <Ionicons name="time" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="RiderProfile"
        component={ProfileScreen}
        options={{
          title: "Profile",
          tabBarIcon: ({ color, size }) => <Ionicons name="person" color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
}

export default function RiderNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="RiderTabs" component={RiderTabs} options={{ headerShown: false }} />
      <Stack.Screen name="RideTracking" component={RideTrackingScreen} options={{ title: "Your ride" }} />
      <Stack.Screen name="RateDriver" component={RateDriverScreen} options={{ title: "Rate trip" }} />
    </Stack.Navigator>
  );
}
