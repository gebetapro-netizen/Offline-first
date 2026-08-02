import { useState } from "react"
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import { useRecordActions } from "../hooks/useRecords"
import { useSyncStatus } from "../hooks/useSyncContext"

type Props = {
  visible: boolean
  onClose: () => void
}

export function CreateRecordSheet({ visible, onClose }: Props) {
  const { createRecord } = useRecordActions()
  const { isOnline } = useSyncStatus()
  const offline = !isOnline

  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [amount, setAmount] = useState("")

  const reset = () => {
    setTitle("")
    setBody("")
    setAmount("")
  }

  const submit = () => {
    if (!title.trim()) return
    // Writes to the MergeableStore + SQLite synchronously; replication is the
    // synchronizer's problem, so this never blocks on the network.
    createRecord({ title: title.trim(), body: body.trim(), amount: Number.parseFloat(amount) || 0 })
    reset()
    onClose()
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable className="flex-1 bg-black/60" onPress={onClose} accessibilityLabel="Close" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View className="rounded-t-3xl border-t border-slate-800 bg-slate-900 px-5 pb-10 pt-4">
          <View className="mx-auto mb-5 h-1 w-10 rounded-full bg-slate-700" />

          <View className="mb-5 flex-row items-center justify-between">
            <Text className="text-lg font-bold text-slate-50">New record</Text>
            <Pressable onPress={onClose} className="rounded-full bg-slate-800 p-2 active:opacity-70">
              <Ionicons name="close" size={16} color="#94a3b8" />
            </Pressable>
          </View>

          <Field label="Title" value={title} onChangeText={setTitle} placeholder="Warehouse audit #4822" autoFocus />
          <Field label="Details" value={body} onChangeText={setBody} placeholder="Bay 4 · 12 items" />
          <Field label="Amount" value={amount} onChangeText={setAmount} placeholder="0.00" keyboardType="decimal-pad" />

          <View
            className={`mt-1 flex-row items-center gap-2 rounded-xl border px-3 py-2.5 ${
              offline ? "border-orange-500/30 bg-orange-500/10" : "border-emerald-500/30 bg-emerald-500/10"
            }`}
          >
            <Ionicons
              name={offline ? "save-outline" : "cloud-upload-outline"}
              size={14}
              color={offline ? "#fdba74" : "#6ee7b7"}
            />
            <Text className={`flex-1 text-[11px] leading-relaxed ${offline ? "text-orange-200" : "text-emerald-200"}`}>
              {offline
                ? "Saved to this device and queued — it uploads automatically when you reconnect."
                : "Saved locally first, then uploaded to the cloud right away."}
            </Text>
          </View>

          <Pressable
            onPress={submit}
            disabled={!title.trim()}
            accessibilityRole="button"
            className={`mt-5 items-center rounded-xl py-4 ${title.trim() ? "bg-emerald-500 active:opacity-80" : "bg-slate-800"}`}
          >
            <Text className={`text-sm font-bold ${title.trim() ? "text-emerald-950" : "text-slate-500"}`}>
              Save record
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

function Field({
  label,
  ...props
}: { label: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View className="mb-4">
      <Text className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</Text>
      <TextInput
        placeholderTextColor="#475569"
        className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-base text-slate-50"
        {...props}
      />
    </View>
  )
}
