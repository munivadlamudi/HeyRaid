import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import DriverHomeScreen from "../screens/driver/DriverHomeScreen";
import DriverHistoryScreen from "../screens/driver/DriverHistoryScreen";
import ProfileScreen from "../screens/shared/ProfileScreen";
import ActiveTripScreen from "../screens/driver/ActiveTripScreen";
import type { DriverStackParamList, DriverTabParamList } from "./types";

const Tab = createBottomTabNavigator<DriverTabParamList>();
const Stack = createNativeStackNavigator<DriverStackParamList>();

function DriverTabs() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: false, tabBarActiveTintColor: "#111" }}>
      <Tab.Screen
        name="DriverHome"
        component={DriverHomeScreen}
        options={{ title: "Drive", tabBarIcon: ({ color, size }) => <Ionicons name="car" color={color} size={size} /> }}
      />
      <Tab.Screen
        name="DriverHistory"
        component={DriverHistoryScreen}
        options={{
          title: "Earnings",
          tabBarIcon: ({ color, size }) => <Ionicons name="cash" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="DriverProfile"
        component={ProfileScreen}
        options={{
          title: "Profile",
          tabBarIcon: ({ color, size }) => <Ionicons name="person" color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
}

export default function DriverNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="DriverTabs" component={DriverTabs} options={{ headerShown: false }} />
      <Stack.Screen name="ActiveTrip" component={ActiveTripScreen} options={{ title: "Active trip" }} />
    </Stack.Navigator>
  );
}
