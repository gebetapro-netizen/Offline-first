import { Stack } from 'expo-router'
import { ActivityIndicator, Text, View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { Provider } from 'tinybase/ui-react'
import { useLocalStore } from '../hooks/useLocalStore'
import { SyncProvider } from '../hooks/useSyncContext'
import { STORE_LOCAL } from '../lib/schema'
import '../global.css'

export default function RootLayout() {
  // Initialize SQLite persistence & Cloudflare WS synchronizer
  const { store, localStore, isReady, isOnline, isSyncing, sync } = useLocalStore('room-default')

  if (!isReady) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-slate-950">
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text className="text-sm text-slate-500">Opening local database</Text>
      </View>
    )
  }

  return (
    // `store` is the default (synchronized) store; `storesById` exposes the
    // local-only metadata store to hooks via their trailing store-id argument.
    <Provider store={store} storesById={{ [STORE_LOCAL]: localStore }}>
      <SyncProvider isOnline={isOnline} isSyncing={isSyncing} sync={sync}>
        <SafeAreaProvider>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: '#020617' },
            }}
          />
        </SafeAreaProvider>
      </SyncProvider>
    </Provider>
  )
}
