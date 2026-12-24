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
  shortDate,
  Stay,
} from '@/constants/boarding';

export function StayCalendar({
  value,
  onChange,
  blocked,
  demo = false,
}: {
  value: Stay;
  onChange: (s: Stay) => void;
  blocked: string[];
  demo?: boolean;
}) {
  const today = dayKey(new Date()),
    limit = offset(today, 90);
  const [page, setPage] = useState(() => (value.start || offset(today, 1)).slice(0, 7));
  const first = localDay(page + '-01');
  const weekdays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = Math.ceil((length + first.getDay()) / 7) * 7;
  const count = nights(value);
  const [warning, setWarning] = useState('');
  const pickingEnd = !!value.start && !value.end;
  function change(n: number) {
    const d = new Date(first);
    d.setMonth(first.getMonth() + n);
    setPage(dayKey(d).slice(0, 7));
  }
  const monthButton = (n: number) => {
    const disabled = n < 0 ? page <= today.slice(0, 7) : page >= limit.slice(0, 7);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={n < 0 ? 'Previous month' : 'Next month'}
        style={[s.center, { width: 42, opacity: disabled ? 0.28 : 1 }]}
        disabled={disabled}
        onPress={() => change(n)}
      >
        <Ionicons size={20} color={c.ink} name={n < 0 ? 'chevron-back' : 'chevron-forward'} />
      </Pressable>
    );
  };
  return (
    <View style={[s.card, { padding: 12, gap: 8 }]}>
      <View style={[s.row, { paddingHorizontal: 5 }]}>
        {(['start', 'end'] as const).map((k, i) => (
          <View
            key={k}
            style={{
              flex: 1,
              gap: 4,
              borderBottomWidth: 2,
              paddingBottom: 9,
              borderColor: i === Number(pickingEnd) ? c.orange : c.line,
            }}
          >
            <Text style={s.label}>{i ? 'Check-out' : 'Check-in'}</Text>
            <Text style={[s.subtitle, { fontSize: 21, color: value[k] ? c.ink : c.muted }]}>
              {value[k] ? shortDate(value[k]) : 'Add date'}
            </Text>
          </View>
        ))}
      </View>
      <View style={s.between}>
        {monthButton(-1)}
        <Text style={{ fontSize: 17, color: c.ink, fontWeight: '600' }}>
          {first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </Text>
        {monthButton(1)}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {weekdays.map((w) => (
          <Text
            key={w}
            style={{
              flex: 1,
              textAlign: 'center',
              color: c.muted,
              fontSize: 12,
              fontWeight: '600',
            }}
          >
            {w}
          </Text>
        ))}
      </View>
      <View style={{ gap: 2 }}>
        {Array.from({ length: cells / 7 }, (_, r) => (
          <View key={r} style={{ flexDirection: 'row' }}>
            {weekdays.map((w, col) => {
              const num = r * 7 + col - first.getDay() + 1;
              if (num < 1 || num > length) return <View key={w} style={{ flex: 1 }} />;
              const day = offset(dayKey(first), num - 1);
              const busy = blocked.includes(day);
              const selected = day === value.start || day === value.end;
              const inside = day > value.start && day < value.end;
              const next = chooseDate(value, day, blocked, today);
              const disabled = day <= today || day > limit || (!next && (busy || day === limit));
              const checkout = busy && !!next;
              return (
                <Pressable
                  key={w}
                  accessibilityRole="button"
                  accessibilityLabel={
                    day + (checkout ? ' checkout only' : busy ? ' unavailable' : '')
                  }
                  accessibilityState={{ disabled, selected }}
                  disabled={disabled}
                  onPress={() => {
                    if (!next) {
                      setWarning('Choose a stay that does not cross a blocked night.');
                      return;
                    }
                    setWarning('');
                    onChange(next);
                  }}
                  style={{
                    flex: 1,
                    minHeight: 42,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: inside ? c.cream : 'transparent',
                  }}
                >
                  {selected && !!value.end && (
                    <View
                      style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        width: '50%',
                        ...(day === value.start ? { right: 0 } : { left: 0 }),
                        backgroundColor: c.cream,
                      }}
                    />
                  )}
                  <View
                    style={{
                      alignItems: 'center',
                      justifyContent: 'center',
                      height: 36,
                      width: '100%',
                      maxWidth: 36,
                      borderRadius: 20,
                      backgroundColor: selected ? c.ink : 'transparent',
                      borderWidth: checkout && !selected ? 1 : 0,
                      borderColor: c.accent,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: selected ? '700' : '500',
                        color: selected ? 'white' : disabled ? '#a69e95' : c.ink,
                        textDecorationLine:
                          busy && !selected && !checkout ? 'line-through' : 'none',
                      }}
                    >
                      {num}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <View style={[s.between, { paddingHorizontal: 4 }]}>
        <Text style={{ flex: 1, color: c.muted, fontSize: 13, lineHeight: 18 }}>
          <Text style={{ textDecorationLine: 'line-through' }}>12</Text>{' '}
          {demo ? 'Sample blocked nights' : 'Blocked nights'}
          {pickingEnd ? ' · Outlined dates are checkout only.' : ''}
        </Text>
        <Pressable
          accessibilityRole="button"
          style={s.center}
          onPress={() => {
            onChange(emptyStay);
            setWarning('');
          }}
        >
          <Text style={s.link}>Clear</Text>
        </Pressable>
      </View>
      {!!warning && (
        <Text accessibilityRole="alert" style={s.link}>
          {warning}
        </Text>
      )}
      {count > 0 && (
        <Text style={[s.body, { textAlign: 'center', color: c.ink }]}>
          {count} {count === 1 ? 'night' : 'nights'} · Noon to noon
        </Text>
      )}
    </View>
  );
}
