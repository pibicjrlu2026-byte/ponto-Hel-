import { StyleSheet, View } from "react-native";
import { maskTime, TIME_MASK_LENGTH } from "@/shared/format/time";
import {
  DAY_SHORT,
  FULL_DAY,
  groupAccessibleText,
  is24h,
  MAX_SCHEDULE_GROUPS,
  newGroup,
  WEEK_ORDER,
  type ScheduleGroup,
  type WeeklySchedule,
} from "@/shared/schedule/weeklySchedule";
import { ActionButton } from "@/shared/ui/ActionButton";
import { MaskedField } from "@/shared/ui/MaskedField";
import { Body, Card } from "@/shared/ui/Screen";
import { spacing } from "@/shared/ui/theme";

type Props = { value: WeeklySchedule; onChange: (schedule: WeeklySchedule) => void };

/** Dias ainda sem horário, para começar o próximo grupo (ex.: depois de Seg–Sex, sobra Sáb e Dom). */
const freeDays = (schedule: WeeklySchedule) => WEEK_ORDER.filter((d) => !schedule.some((g) => g.days.includes(d)));

function GroupEditor({ group, index, onChange, onRemove }: { group: ScheduleGroup; index: number; onChange: (g: ScheduleGroup) => void; onRemove: () => void }) {
  const fullDay = is24h(group);
  const toggleDay = (d: number) => onChange({ ...group, days: group.days.includes(d) ? group.days.filter((x) => x !== d) : [...group.days, d] });
  return (
    <Card>
      <Body muted>{group.days.length ? groupAccessibleText(group) : `Horário ${index + 1}: escolha os dias`}</Body>
      <View style={styles.chips}>
        {WEEK_ORDER.map((d) => (
          <View key={d} style={styles.chip}>
            <ActionButton
              testID={`schedule-${index}-day-${d}`}
              label={DAY_SHORT[d]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: group.days.includes(d) }}
              selected={group.days.includes(d)}
              onPress={() => toggleDay(d)}
            />
          </View>
        ))}
      </View>
      <ActionButton
        testID={`schedule-${index}-24h`}
        label="24 horas"
        accessibilityRole="switch"
        accessibilityState={{ checked: fullDay }}
        selected={fullDay}
        onPress={() => onChange(fullDay ? { ...newGroup(group.days) } : { ...group, ...FULL_DAY })}
      />
      {!fullDay ? (
        <View style={styles.times}>
          <View style={styles.time}>
            <MaskedField label="Abre às" placeholder="08:00" value={group.open} mask={maskTime} maskLength={TIME_MASK_LENGTH} onChangeText={(open) => onChange({ ...group, open })} />
          </View>
          <View style={styles.time}>
            <MaskedField label="Fecha às" placeholder="18:00" value={group.close} mask={maskTime} maskLength={TIME_MASK_LENGTH} onChangeText={(close) => onChange({ ...group, close })} />
          </View>
        </View>
      ) : null}
      <ActionButton label="Remover este horário" variant="danger" onPress={onRemove} />
    </Card>
  );
}

/**
 * Horário de funcionamento (issue #179): primeiro os dias, depois a hora de abrir e
 * de fechar. Mais de um horário para dias diferentes (Seg–Sex 8h às 18h; Sáb 8h às 12h).
 */
export function SchedulePicker({ value, onChange }: Props) {
  const update = (i: number) => (g: ScheduleGroup) => onChange(value.map((x, j) => (j === i ? g : x)));
  const remove = (i: number) => () => onChange(value.filter((_, j) => j !== i));
  const rest = freeDays(value);
  const canAdd = value.length < MAX_SCHEDULE_GROUPS;
  return (
    <View style={styles.wrap}>
      {value.map((g, i) => (
        <GroupEditor key={i} group={g} index={i} onChange={update(i)} onRemove={remove(i)} />
      ))}
      {canAdd ? (
        <ActionButton
          testID="schedule-add"
          label={!value.length ? "Escolher dias e horário" : rest.length ? "Adicionar horário para outros dias" : "Adicionar outro período"}
          onPress={() => onChange([...value, newGroup(value.length ? [...rest] : [1, 2, 3, 4, 5])])}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  chip: { minWidth: 56, flexGrow: 1 },
  times: { flexDirection: "row", gap: spacing.sm },
  time: { flex: 1 },
});
