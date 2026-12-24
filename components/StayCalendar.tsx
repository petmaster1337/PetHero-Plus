import React, { useState } from 'react';
import { View, Pressable, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ui as s, palette as c } from './CareBrand';
import {
  chooseDate,
  dayKey,
  emptyStay,
  localDay,
  nights,
  offset,
  Stay,
  validStay,
} from '@/constants/boarding';

const weekdays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const friendly = (key: string) =>
  localDay(key).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const month = (key: string) => key.slice(0, 7);
export function StayCalendar({
  value,
  onChange,
  blocked,
  demo = false,
  single = false,
  allowToday = false,
}: {
  value: Stay;
  onChange: (s: Stay) => void;
  blocked: string[];
  demo?: boolean;
  single?: boolean;
  allowToday?: boolean;
}) {
  const today = dayKey(new Date()),
    min = single && allowToday ? today : offset(today, 1),
    limit = offset(today, 90);
  const [page, setPage] = useState(() => month(value.start || min));
  const [editing, setEditing] = useState<'start' | 'end' | null>(null);
  const [warning, warn] = useState('');
  const active = single ? 'start' : editing || (!value.start ? 'start' : !value.end ? 'end' : null);
  const first = localDay(page + '-01');
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const count = nights(value);
  const selectingEnd = active === 'end';
  const seed = selectingEnd ? { start: value.start, end: '' } : emptyStay;
  const firstBlock = blocked.filter((k) => k > value.start).sort()[0];
  function monthButton(n: number) {
    const disabled = n < 0 ? page <= month(min) : page >= month(limit);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={n < 0 ? 'Previous month' : 'Next month'}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => {
          const next = new Date(first);
          next.setMonth(first.getMonth() + n);
          setPage(month(dayKey(next)));
          warn('');
        }}
        style={[
          s.center,
          { width: 44, borderRadius: 22, backgroundColor: c.cream, opacity: disabled ? 0.32 : 1 },
        ]}
      >
        <Ionicons size={19} color={c.ink} name={n < 0 ? 'chevron-back' : 'chevron-forward'} />
      </Pressable>
    );
  }
  function cell(r: number, col: number) {
    const num = r * 7 + col - first.getDay() + 1;
    if (num < 1 || num > length) return <View key={col} style={{ flex: 1 }} />;
    const day = offset(dayKey(first), num - 1);
    const busy = blocked.includes(day);
    const selected = day === value.start || day === value.end;
    const inside = day > value.start && day < value.end;
    const next = single ? { start: day, end: '' } : chooseDate(seed, day, blocked, today);
    const outside = day < min || day > limit;
    const checkout = !!next && !single && (busy || day === limit);
    const disabled = outside || (single ? busy : !next && (busy || day === limit));
    const crosses = !disabled && !next;
    const tap = () => {
      if (!next) {
        warn(
          'A blocked night falls within this stay. Choose an earlier check-out or change check-in.',
        );
        return;
      }
      warn('');
      setEditing(null);
      const adjusted = { start: day, end: value.end };
      onChange(
        !single && editing === 'start' && validStay(adjusted, blocked, today) ? adjusted : next,
      );
    };
    return (
      <Pressable
        key={col}
        accessibilityRole="button"
        accessibilityLabel={day + (checkout ? ' checkout only' : busy ? ' unavailable' : '')}
        accessibilityState={{ disabled, selected }}
        disabled={disabled}
        onPress={tap}
        style={[s.center, { flex: 1 }]}
      >
        {(inside || (selected && !!value.end)) && (
          <View
            style={{
              position: 'absolute',
              top: 3,
              bottom: 3,
              left: day === value.start ? '50%' : 0,
              right: day === value.end ? '50%' : 0,
              backgroundColor: '#ffe4bd',
            }}
          />
        )}
        <View
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 38,
            width: '100%',
            maxWidth: 38,
            borderRadius: 20,
            backgroundColor: selected ? c.ink : 'transparent',
            borderWidth: checkout && !selected ? 1.5 : 0,
            borderColor: c.accent,
          }}
        >
          <Text
            style={{
              fontSize: 15,
              fontWeight: selected || inside ? '700' : '500',
              color: selected
                ? 'white'
                : outside
                  ? '#c1bcb5'
                  : disabled || crosses
                    ? '#847e76'
                    : c.ink,
              textDecorationLine:
                busy && !checkout && !selected && !outside ? 'line-through' : 'none',
            }}
          >
            {num}
          </Text>
          {day === today && (
            <View
              style={{
                position: 'absolute',
                bottom: 2,
                width: 5,
                height: 5,
                borderRadius: 3,
                backgroundColor: c.orange,
              }}
            />
          )}
        </View>
      </Pressable>
    );
  }
  return (
    <View style={[s.card, { padding: 10, gap: 7, borderRadius: 22 }]}>
      <View style={[s.row, { gap: 6 }]}>
        {(['start', 'end'] as const).map((k) =>
          single && k === 'end' ? null : (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityState={{ selected: active === k }}
              disabled={k === 'end' && !value.start}
              onPress={() => {
                setEditing(k);
                warn('');
                setPage(month(value[k] || value.start || min));
              }}
              style={{
                flex: 1,
                padding: 10,
                borderRadius: 13,
                backgroundColor: active === k ? c.cream : '#f8f7f5',
                gap: 5,
              }}
            >
              <Text style={[s.label, { fontSize: 10, letterSpacing: 1 }]}>
                {single ? 'Start date' : k === 'start' ? 'Check-in' : 'Check-out'}
              </Text>
              <Text style={{ fontSize: 15, color: value[k] ? c.ink : c.muted, fontWeight: '600' }}>
                {value[k] ? friendly(value[k]) : 'Add date'}
              </Text>
            </Pressable>
          ),
        )}
        {single && (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setPage(month(min));
              onChange({ start: min, end: '' });
            }}
            style={[s.center, { paddingHorizontal: 8 }]}
          >
            <Text style={s.link}>{allowToday ? 'Today' : 'Tomorrow'}</Text>
          </Pressable>
        )}
      </View>
      <View style={s.between}>
        {monthButton(-1)}
        <Text
          accessibilityLiveRegion="polite"
          style={{ flex: 1, textAlign: 'center', fontWeight: '600', fontSize: 17, color: c.ink }}
        >
          {first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </Text>
        {monthButton(1)}
      </View>
      <View style={{ flexDirection: 'row', paddingTop: 4 }}>
        {weekdays.map((w) => (
          <Text
            key={w}
            style={{
              flex: 1,
              color: c.muted,
              textAlign: 'center',
              fontWeight: '600',
              fontSize: 12,
            }}
          >
            {w}
          </Text>
        ))}
      </View>
      <View>
        {Array.from({ length: Math.ceil((length + first.getDay()) / 7) }, (_, r) => (
          <View key={r} style={{ flexDirection: 'row' }}>
            {weekdays.map((_, col) => cell(r, col))}
          </View>
        ))}
      </View>
      {!single && (
        <View style={[s.between, { borderTopWidth: 1, borderColor: c.line, paddingHorizontal: 5 }]}>
          <View style={{ flex: 1, gap: 4, paddingTop: 7 }}>
            <Text
              accessibilityLiveRegion="polite"
              style={{ color: c.ink, fontSize: 14, fontWeight: '600' }}
            >
              {selectingEnd
                ? 'Choose check-out'
                : active === 'start'
                  ? 'Choose check-in'
                  : count + ' ' + (count === 1 ? 'night' : 'nights') + ' · Noon to noon'}
            </Text>
            <Text style={{ color: c.muted, fontSize: 12, lineHeight: 17 }}>
              <Text style={{ textDecorationLine: 'line-through' }}>12</Text>{' '}
              {demo ? 'Sample blocked nights' : 'Blocked nights'}
              {selectingEnd && firstBlock ? ' · Outlined dates are checkout only.' : ''}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            style={[s.center, { minWidth: 48 }]}
            onPress={() => {
              onChange(emptyStay);
              warn('');
              setEditing(null);
              setPage(month(min));
            }}
          >
            <Text style={s.link}>Clear</Text>
          </Pressable>
        </View>
      )}
      {!!warning && (
        <Text accessibilityRole="alert" style={s.link}>
          {warning}
        </Text>
      )}
    </View>
  );
}
