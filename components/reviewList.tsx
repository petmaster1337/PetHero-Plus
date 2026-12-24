import React, { useState, useEffect } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getReviews } from '@/services/review.service';
import { palette as c, ui as s } from './CareBrand';
type Review = { _id?: string; grade: number; description?: string; createdAt?: string };
export default function ReviewList({ uid }: { uid: string }) {
  const [reviews, set] = useState<Review[] | null>(null);
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const [all, expand] = useState(false);
  useEffect(() => {
    let current = true;
    set(null);
    fail(false);
    getReviews(uid)
      .then((rows) => {
        if (current) set(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {
        if (current) fail(true);
      });
    return () => {
      current = false;
    };
  }, [uid, attempt]);
  const scored =
    reviews?.filter(
      (v) => v.grade != null && Number.isFinite(Number(v.grade)) && v.grade >= 0 && v.grade <= 10,
    ) || [];
  const rating = scored.length
    ? scored.reduce((total, row) => total + Number(row.grade), 0) / scored.length / 2
    : null;
  return (
    <View style={{ gap: 12, borderTopWidth: 1, borderColor: c.line, paddingTop: 18 }}>
      <View style={s.between}>
        <Text style={[s.subtitle, { fontSize: 23 }]}>Reviews</Text>
        {rating !== null && (
          <View style={[s.row, { gap: 5 }]}>
            <Ionicons name="star" color={c.accent} size={16} />
            <Text style={{ fontSize: 15, color: c.ink, fontWeight: '600' }}>
              {rating.toFixed(1)} · {reviews?.length}
            </Text>
          </View>
        )}
      </View>
      {failed ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => retry((n) => n + 1)}
          style={[s.row, { minHeight: 44 }]}
        >
          <Text style={s.link}>Couldn’t load reviews. Retry</Text>
        </Pressable>
      ) : !reviews ? (
        <Text style={s.body}>Loading reviews…</Text>
      ) : !reviews.length ? (
        <Text style={s.body}>No reviews yet.</Text>
      ) : (
        <>
          {reviews.slice(0, all ? reviews.length : 2).map((item, i) => {
            const date = item.createdAt ? new Date(item.createdAt) : null;
            return (
              <View key={item._id || i} style={[s.card, { gap: 7, borderRadius: 17 }]}>
                <View style={s.between}>
                  {scored.includes(item) && (
                    <Text style={s.link}>{(item.grade / 2).toFixed(1)} / 5</Text>
                  )}
                  {date && Number.isFinite(date.getTime()) && (
                    <Text style={{ color: c.muted }}>
                      {date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                    </Text>
                  )}
                </View>
                {!!item.description && <Text style={s.body}>{item.description}</Text>}
              </View>
            );
          })}
          {reviews.length > 2 && (
            <Pressable accessibilityRole="button" style={s.center} onPress={() => expand(!all)}>
              <Text style={s.link}>{all ? 'Show less' : 'See all reviews'}</Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}
