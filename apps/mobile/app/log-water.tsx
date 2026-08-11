import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon } from '../src/components/Icon'
import { localDate, logWater, undoLastWater, waterTotalMl } from '../src/data/repo'
import { useTheme } from '../src/theme/ThemeProvider'
import { radius, space, type } from '../src/theme/tokens'

/**
 * Log water.
 *
 * The store is millilitres (see repo.logWater), but this is a US-facing surface
 * so every number the user touches is fluid ounces. Quick-add covers the
 * containers people actually drink from — glass, bottle, large bottle — and a
 * custom field takes any amount. Nothing here is a model or an estimate: it is
 * the user's own number, appended one pour at a time, and "Undo last" removes
 * exactly the last one.
 */

const ML_PER_FL_OZ = 29.5735

function flOz(ml: number): number {
  return ml / ML_PER_FL_OZ
}

interface Quick {
  label: string
  oz: number
}

const QUICK: Quick[] = [
  { label: 'Glass', oz: 8 },
  { label: 'Bottle', oz: 16.9 },
  { label: 'Large bottle', oz: 24 },
  { label: 'Mug', oz: 12 },
]

export default function LogWater() {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const [totalMl, setTotalMl] = useState(0)
  const [custom, setCustom] = useState('')
  const [busy, setBusy] = useState(false)

  const today = localDate(Date.now())

  const refresh = useCallback(async () => {
    setTotalMl(await waterTotalMl(today))
  }, [today])

  useFocusEffect(
    useCallback(() => {
      void refresh()
    }, [refresh]),
  )

  async function add(oz: number) {
    if (busy || !Number.isFinite(oz) || oz <= 0) return
    setBusy(true)
    await logWater(oz * ML_PER_FL_OZ, Date.now())
    await refresh()
    setBusy(false)
  }

  async function addCustom() {
    const oz = Number.parseFloat(custom)
    if (!Number.isFinite(oz) || oz <= 0) return
    await add(oz)
    setCustom('')
  }

  async function undo() {
    if (busy) return
    setBusy(true)
    await undoLastWater(today)
    await refresh()
    setBusy(false)
  }

  const totalOz = flOz(totalMl)
  const customOz = Number.parseFloat(custom)
  const customValid = Number.isFinite(customOz) && customOz > 0

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: theme.bgSunken }]}
        >
          <View style={{ transform: [{ scaleX: -1 }] }}>
            <Icon name="chevron" size={18} color={theme.text} />
          </View>
        </Pressable>
        <View style={styles.headerTitle}>
          <Icon name="water" size={20} color={theme.protein} />
          <Text style={[type.bodyStrong, { color: theme.text, fontSize: 17 }]}>Water</Text>
        </View>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <Text style={[type.title, { color: theme.text, fontSize: 34 }]}>Log Water</Text>

        {/* Today's total */}
        <View style={[styles.totalCard, { backgroundColor: theme.bgSunken }]}>
          <View style={{ flex: 1 }}>
            <Text style={[type.caption, { color: theme.textMuted }]}>Today</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 2 }}>
              <Text style={[styles.totalNum, { color: theme.text }]}>
                {totalOz.toLocaleString(undefined, { maximumFractionDigits: totalOz < 10 ? 1 : 0 })}
              </Text>
              <Text style={[type.body, { color: theme.textMuted }]}>fl oz</Text>
            </View>
          </View>
          <Icon name="water" size={44} color={theme.protein} />
        </View>

        <Text style={[type.label, { color: theme.textMuted, marginTop: space.xl }]}>Quick add</Text>
        <View style={styles.quickGrid}>
          {QUICK.map((q) => (
            <Pressable
              key={q.label}
              accessibilityRole="button"
              accessibilityLabel={`Add ${q.label}, ${q.oz} fluid ounces`}
              disabled={busy}
              onPress={() => add(q.oz)}
              style={[styles.quickCard, { backgroundColor: theme.bgSunken }]}
            >
              <Icon name="water" size={26} color={theme.protein} />
              <Text style={[type.bodyStrong, { color: theme.text, marginTop: space.sm }]}>{q.label}</Text>
              <Text style={[type.caption, { color: theme.textMuted }]}>{q.oz} fl oz</Text>
            </Pressable>
          ))}
        </View>

        <Text style={[type.label, { color: theme.textMuted, marginTop: space.xl }]}>Custom amount</Text>
        <View style={styles.customRow}>
          <TextInput
            accessibilityLabel="Custom amount in fluid ounces"
            keyboardType="decimal-pad"
            placeholder="fl oz"
            placeholderTextColor={theme.textFaint}
            value={custom}
            onChangeText={setCustom}
            onSubmitEditing={addCustom}
            returnKeyType="done"
            style={[styles.customInput, { color: theme.text, borderColor: theme.border }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add custom amount"
            disabled={!customValid || busy}
            onPress={addCustom}
            style={[styles.addBtn, { backgroundColor: customValid ? theme.text : theme.border }]}
          >
            <Icon name="plus" size={22} color={theme.bg} weight={2.2} />
          </Pressable>
        </View>

        {totalMl > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={undo}
            disabled={busy}
            hitSlop={space.sm}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.xl }}
          >
            <Icon name="minus" size={16} color={theme.protein} />
            <Text style={[type.label, { color: theme.protein }]}>Undo last</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  totalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    padding: space.lg,
    paddingVertical: space.xl,
    borderRadius: radius.lg,
    marginTop: space.xl,
  },
  totalNum: { fontSize: 40, fontWeight: '800', letterSpacing: -1.4 },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.md,
    marginTop: space.md,
  },
  quickCard: {
    width: '47%',
    alignItems: 'center',
    paddingVertical: space.lg,
    borderRadius: radius.lg,
  },
  customRow: { flexDirection: 'row', gap: space.md, marginTop: space.md },
  customInput: {
    flex: 1,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    fontSize: 20,
    fontWeight: '700',
    minHeight: 56,
  },
  addBtn: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
