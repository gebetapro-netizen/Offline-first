import { useRef } from "react"
import { Animated, Pressable, Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"

type Props = {
  onPress: () => void
  label?: string
  /** Shown as a small counter bubble, e.g. queued offline writes. */
  badgeCount?: number
  offline?: boolean
}

export function FloatingActionButton({ onPress, label = "New record", badgeCount = 0, offline }: Props) {
  const scale = useRef(new Animated.Value(1)).current

  const animate = (toValue: number) =>
    Animated.spring(scale, { toValue, useNativeDriver: true, speed: 40, bounciness: 6 }).start()

  return (
    <View className="absolute bottom-8 right-5" pointerEvents="box-none">
      <Animated.View style={{ transform: [{ scale }] }}>
        <Pressable
          onPress={onPress}
          onPressIn={() => animate(0.93)}
          onPressOut={() => animate(1)}
          accessibilityRole="button"
          accessibilityLabel={label}
          className="flex-row items-center gap-2 rounded-full bg-emerald-500 px-5 py-4 shadow-lg shadow-emerald-500/30"
        >
          <Ionicons name="add" size={20} color="#052e16" />
          <Text className="text-sm font-bold text-emerald-950">{label}</Text>
        </Pressable>
      </Animated.View>

      {badgeCount > 0 ? (
        <View
          className={`absolute -right-1 -top-1 min-w-[22px] items-center justify-center rounded-full border-2 border-slate-950 px-1 py-0.5 ${
            offline ? "bg-orange-400" : "bg-sky-400"
          }`}
        >
          <Text className="text-[10px] font-bold text-slate-950">{badgeCount > 99 ? "99+" : badgeCount}</Text>
        </View>
      ) : null}
    </View>
  )
}
