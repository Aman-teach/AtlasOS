import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { TaskListHeader } from '@/components/tasks/TaskListHeader';

export default function TasksDirectoryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { tags, tasks } = useAtlas();
  const [search, setSearch] = useState('');

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const todayStr = new Date().toISOString().split('T')[0];
  const tomorrowObj = new Date();
  tomorrowObj.setDate(tomorrowObj.getDate() + 1);
  const tomorrowStr = tomorrowObj.toISOString().split('T')[0];

  const getCount = (filter: string) => {
    const activeTasks = tasks.filter(t => t.status !== 'done');
    if (filter === 'today') return activeTasks.filter(t => t.scheduledFor?.startsWith(todayStr)).length;
    if (filter === 'tomorrow') return activeTasks.filter(t => t.scheduledFor?.startsWith(tomorrowStr)).length;
    if (filter === 'planned') return activeTasks.filter(t => t.scheduledFor && t.scheduledFor > tomorrowStr).length;
    if (filter === 'completed') return tasks.filter(t => t.status === 'done').length;
    return 0;
  };

  // Global Stats calculation
  const activeTasks = tasks.filter(t => t.status !== 'done');
  const estimatedMinutes = activeTasks.reduce((sum, t) => sum + (t.estimateMin || 0), 0);
  const incompleteCount = activeTasks.length;
  const timeSpentMinutes = tasks.reduce((sum, t) => sum + (t.accumulatedFocusMin || 0), 0);
  const completedCount = tasks.filter(t => t.status === 'done').length;

  const NavItem = ({ icon, label, filter, color, route }: { icon: keyof typeof Ionicons.glyphMap, label: string, filter?: string, color: string, route?: string }) => {
    const count = filter ? getCount(filter) : 0;
    return (
      <Pressable 
        style={styles.navItem} 
        onPress={() => {
          if (route) router.push(route as any);
          else router.push(`/(tabs)/tasks/list?filter=${filter}`);
        }}
      >
        <Ionicons name={icon} size={24} color={color} style={styles.navIcon} />
        <Text style={[styles.navLabel, { color: colors.foreground }]}>{label}</Text>
        {count > 0 && (
          <Text style={[styles.navCount, { color: colors.mutedForeground }]}>{count}</Text>
        )}
      </Pressable>
    );
  };

  const TagItem = ({ tag }: { tag: any }) => {
    const count = tasks.filter(t => t.status !== 'done' && t.tagIds?.includes(tag.id)).length;
    return (
      <Pressable 
        style={styles.navItem} 
        onPress={() => router.push(`/(tabs)/tasks/list?tagId=${tag.id}`)}
      >
        <Ionicons name="pricetag" size={20} color={tag.color} style={styles.navIcon} />
        <Text style={[styles.navLabel, { color: colors.foreground }]}>{tag.name}</Text>
        {count > 0 && (
          <Text style={[styles.navCount, { color: colors.mutedForeground }]}>{count}</Text>
        )}
      </Pressable>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
          Tasks
        </Text>
        <Pressable onPress={() => router.push('/stats')} hitSlop={10}>
          <Ionicons name="stats-chart" size={24} color={colors.primary} />
        </Pressable>
      </View>

      <ScrollView 
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      >
        <TaskListHeader 
          estimatedMinutes={estimatedMinutes}
          incompleteCount={incompleteCount}
          timeSpentMinutes={timeSpentMinutes}
          completedCount={completedCount}
        />

        <View style={[styles.searchContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Ionicons name="search" size={20} color={colors.mutedForeground} />
          <TextInput 
            placeholder="Search"
            placeholderTextColor={colors.mutedForeground}
            style={[styles.searchInput, { color: colors.foreground }]}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        <View style={styles.section}>
          <NavItem icon="sunny-outline" label="Today" filter="today" color={colors.craftColor} />
          <NavItem icon="partly-sunny-outline" label="Tomorrow" filter="tomorrow" color={colors.businessColor} />
          <NavItem icon="calendar-outline" label="Planned" filter="planned" color={colors.primary} />
          <NavItem icon="calendar" label="Calendar" color={colors.healthColor} route="/(tabs)/tasks/calendar" />
          <NavItem icon="checkmark-circle-outline" label="Completed" filter="completed" color={colors.mutedForeground} route="/(tabs)/tasks/completed" />
        </View>

        <View style={styles.divider} />

        <View style={styles.section}>
          {tags.map(tag => (
            <TagItem key={tag.id} tag={tag} />
          ))}

          <Pressable style={styles.createTagBtn} onPress={() => {/* TODO */}}>
            <Ionicons name="add" size={24} color={colors.primary} />
            <Text style={[styles.createTagText, { color: colors.primary }]}>Create Tag</Text>
          </Pressable>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  headerTitle: { fontSize: 24 },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 24,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Inter_400Regular',
  },
  section: {
    gap: 8,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
  },
  navIcon: {
    width: 32,
  },
  navLabel: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
  },
  navCount: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
  },
  divider: {
    height: 1,
    backgroundColor: '#00000010', // Light enough for both modes temporarily
    marginVertical: 16,
  },
  createTagBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    marginTop: 8,
  },
  createTagText: {
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
    marginLeft: 8,
  }
});
