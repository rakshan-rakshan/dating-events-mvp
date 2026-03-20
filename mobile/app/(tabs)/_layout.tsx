import React from 'react';
import { Text, Platform } from 'react-native';
import { Tabs } from 'expo-router';

const TAB_COLORS = {
  active: '#E94560',
  inactive: '#9CA3AF',
};

function TabIcon({ name, size }: { name: string; color: string; size: number }) {
  const icons: Record<string, string> = {
    calendar: '\u{1F4C5}',
    user: '\u{1F464}',
  };
  return <Text style={{ fontSize: size - 4 }}>{icons[name] || '\u25CF'}</Text>;
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: TAB_COLORS.active,
        tabBarInactiveTintColor: TAB_COLORS.inactive,
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: '#F3F4F6',
          borderTopWidth: 1,
          paddingBottom: Platform.OS === 'ios' ? 24 : 8,
          paddingTop: 8,
          height: Platform.OS === 'ios' ? 88 : 64,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="events"
        options={{
          title: 'Events',
          tabBarIcon: ({ color, size }) => <TabIcon name="calendar" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'My Events',
          tabBarIcon: ({ color, size }) => <TabIcon name="user" color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
