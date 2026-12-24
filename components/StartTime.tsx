import React, { useState } from 'react';
import { Platform, View, Text, Pressable } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { ui as s, palette as c } from './CareBrand';
import { Ionicons } from '@expo/vector-icons';

export function StartTime({ value, onChange }: { value: Date; onChange: (date: Date) => void }) {
  const [show, setShow] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: show }}
        style={[s.between, { minHeight: 48 }]}
        onPress={() => setShow(!show)}
      >
        <Text style={{ color: c.ink, fontSize: 16, fontWeight: '500' }}>Start time</Text>
        <View style={[s.row, { backgroundColor: c.cream, borderRadius: 14, padding: 12 }]}>
          <Text style={s.link}>
            {value.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
          </Text>
          <Ionicons name="time-outline" size={18} color={c.accent} />
        </View>
      </Pressable>
      {show && (
        <DateTimePicker
          testID="dateTimePicker"
          value={value}
          mode="time"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          themeVariant="light"
          minuteInterval={30}
          onChange={(event, date) => {
            if (Platform.OS !== 'ios' || event.type === 'dismissed') setShow(false);
            if (event.type !== 'set' || !date) return;
            const updated = new Date(value);
            updated.setHours(date.getHours(), date.getMinutes(), 0, 0);
            onChange(updated);
          }}
        />
      )}
      {show && Platform.OS === 'ios' && (
        <Pressable accessibilityRole="button" style={s.center} onPress={() => setShow(false)}>
          <Text style={s.link}>Done</Text>
        </Pressable>
      )}
    </View>
  );
}
