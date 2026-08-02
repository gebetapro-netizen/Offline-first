import { useCallback, useState } from "react"
import { FlatList, RefreshControl, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"

import { SyncStatusHeader } from "../../components/sync-status-header"
import { RecordCard } from "../../components/record-card"
import { FloatingActionButton } from "../../components/floating-action-button"
import { CreateRecordSheet } from "../../components/create-record-sheet"
import { useRecordActions, useRecordIds } from "../../hooks/useRecords"
import { useSyncStatus } from "../../hooks/useSyncContext"

export default function DashboardScreen() {
  // Reactive id list from the MergeableStore: a local write and an inbound
  // merge from another device both flow through this one subscription.
  const rowIds = useRecordIds()
  const { deleteRecord } = useRecordActions()
  const { isOnline, isSyncing, pendingCount, sync } = useSyncStatus()

  const [sheetOpen, setSheetOpen] = useState(false)

  const onRefresh = useCallback(() => {
    void sync()
  }, [sync])

  return (
    <View className="flex-1 bg-slate-950">
      <SafeAreaView edges={["top"]} className="bg-slate-950">
        <SyncStatusHeader />
      </SafeAreaView>

      <FlatList
        data={rowIds}
        keyExtractor={(id) => id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 128, paddingTop: 20 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isSyncing} onRefresh={onRefresh} tintColor="#34d399" />
        }
        ListHeaderComponent={
          <View className="mb-4 flex-row items-center justify-between">
            <Text className="text-sm font-semibold text-slate-300">
              Records <Text className="text-slate-500">({rowIds.length})</Text>
            </Text>
            <Text className="text-[11px] text-slate-600">Long press to delete</Text>
          </View>
        }
        ListEmptyComponent={
          <View className="mt-24 items-center px-8">
            <View className="mb-4 rounded-2xl bg-slate-900 p-5">
              <Ionicons name="documents-outline" size={28} color="#475569" />
            </View>
            <Text className="text-base font-semibold text-slate-300">No records yet</Text>
            <Text className="mt-1 text-center text-xs leading-relaxed text-slate-500">
              Everything you capture is stored on this device first, then merged with the cloud when a
              connection is available.
            </Text>
          </View>
        }
        // Only the rowId is passed down, so each card subscribes to its own row.
        renderItem={({ item }) => <RecordCard rowId={item} onLongPress={deleteRecord} />}
      />

      <FloatingActionButton
        onPress={() => setSheetOpen(true)}
        badgeCount={pendingCount}
        offline={!isOnline}
      />

      <CreateRecordSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} />
    </View>
  )
}
