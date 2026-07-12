import React, { useMemo, useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Platform, Dimensions, Animated, PanResponder } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import * as Haptics from 'expo-haptics';
import Svg, { Line } from 'react-native-svg';

const MAP_SIZE = 2400;
const CENTER_X = MAP_SIZE / 2;
const CENTER_Y = MAP_SIZE / 2;

interface GraphNode {
  id: string;
  type: 'center' | 'area' | 'project' | 'task' | 'memory' | 'capture' | 'review';
  title: string;
  color: string;
  x: number;
  y: number;
  icon: keyof typeof Ionicons.glyphMap;
  size: number;
  data?: any;
}

interface GraphEdge {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}

export default function NexusScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { lifeAreas, projects, tasks, memories, captures, reviews } = useAtlas();

  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);

  // --- Pan Responder for true 2D Dragging ---
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const currentPan = useRef({ x: 0, y: 0 });

  useEffect(() => {
    // Initial center position
    const screenW = Dimensions.get('window').width;
    const screenH = Dimensions.get('window').height;
    const startX = -(CENTER_X - screenW / 2);
    const startY = -(CENTER_Y - screenH / 2);
    
    pan.setValue({ x: startX, y: startY });
    currentPan.current = { x: startX, y: startY };

    const listener = pan.addListener((value) => {
      currentPan.current = value;
    });
    return () => pan.removeListener(listener);
  }, []);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (evt, gestureState) => {
         // Only trigger pan if moving more than a tiny bit (allows taps to pass through)
         return Math.abs(gestureState.dx) > 5 || Math.abs(gestureState.dy) > 5;
      },
      onPanResponderGrant: () => {
        pan.setOffset({
          x: currentPan.current.x,
          y: currentPan.current.y,
        });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: Animated.event(
        [null, { dx: pan.x, dy: pan.y }],
        { useNativeDriver: false }
      ),
      onPanResponderRelease: () => {
        pan.flattenOffset();
      },
    })
  ).current;

  // --- Graph Node Builder ---
  const { nodes, edges } = useMemo(() => {
    let newNodes: GraphNode[] = [];
    let newEdges: GraphEdge[] = [];

    // 1. Center Node (ATLAS)
    newNodes.push({
      id: 'root',
      type: 'center',
      title: 'ATLAS',
      color: colors.primary,
      x: CENTER_X,
      y: CENTER_Y,
      icon: 'infinite',
      size: 64,
    });

    const numAreas = lifeAreas.length || 1;
    const areaRadius = 300;
    const projectRadius = 600;
    const itemRadius = 900;

    lifeAreas.forEach((area, i) => {
      const areaAngle = (i / numAreas) * 2 * Math.PI - Math.PI / 2;
      const ax = CENTER_X + areaRadius * Math.cos(areaAngle);
      const ay = CENTER_Y + areaRadius * Math.sin(areaAngle);

      let areaColor = colors.primary;
      if (area.name === 'Business') areaColor = colors.businessColor;
      if (area.name === 'Craft') areaColor = colors.craftColor;
      if (area.name === 'Health') areaColor = colors.healthColor;
      if (area.name === 'Mind') areaColor = colors.mindColor;
      if (area.name === 'Learning') areaColor = colors.learningColor;

      newNodes.push({
        id: `area_${area.id}`,
        type: 'area',
        title: area.name,
        color: areaColor,
        x: ax,
        y: ay,
        icon: 'planet',
        size: 56,
        data: area
      });

      newEdges.push({
        id: `edge_root_area_${area.id}`,
        x1: CENTER_X, y1: CENTER_Y,
        x2: ax, y2: ay,
        color: areaColor + '60'
      });

      const areaProjects = projects.filter(p => p.lifeAreaId === area.id);
      const numProj = areaProjects.length;

      // Render direct items (Tasks/Memories attached to Life Area but NO Project)
      const directTasks = tasks.filter(t => t.lifeAreaId === area.id && !t.projectId);
      const directMemories = memories.filter(m => m.tags?.includes(area.id) && !projects.some(p => m.tags?.includes(p.id)));
      
      const directItems = [...directTasks.map(t => ({...t, _type: 'task'})), ...directMemories.map(m => ({...m, _type: 'memory'}))];
      const numDirect = directItems.length;

      directItems.forEach((rawItem, d) => {
        const item = rawItem as any;
        const dSpread = 0.8;
        const dOffset = numDirect > 1 ? (d / (numDirect - 1)) * dSpread - (dSpread / 2) : 0;
        const dAngle = areaAngle + Math.PI/4 + dOffset; 
        
        const dx = CENTER_X + projectRadius * Math.cos(dAngle);
        const dy = CENTER_Y + projectRadius * Math.sin(dAngle);

        let icon: any = 'ellipse';
        let title = '';
        if (item._type === 'task') { icon = 'checkbox'; title = item.title; }
        if (item._type === 'memory') { icon = 'git-commit'; title = item.content; }

        newNodes.push({
          id: `direct_${item.id}_${d}`,
          type: item._type as any,
          title: title,
          color: areaColor,
          x: dx,
          y: dy,
          icon,
          size: 36,
          data: item
        });

        newEdges.push({
          id: `edge_area_${area.id}_direct_${item.id}_${d}`,
          x1: ax, y1: ay,
          x2: dx, y2: dy,
          color: areaColor + '30'
        });
      });

      areaProjects.forEach((proj, j) => {
        const angleSpread = 0.8; 
        const pOffset = numProj > 1 ? (j / (numProj - 1)) * angleSpread - (angleSpread / 2) : 0;
        const projAngle = areaAngle + pOffset;
        
        const px = CENTER_X + projectRadius * Math.cos(projAngle);
        const py = CENTER_Y + projectRadius * Math.sin(projAngle);

        newNodes.push({
          id: `proj_${proj.id}`,
          type: 'project',
          title: proj.title,
          color: areaColor,
          x: px,
          y: py,
          icon: 'folder',
          size: 48,
          data: proj
        });

        newEdges.push({
          id: `edge_area_${area.id}_proj_${proj.id}`,
          x1: ax, y1: ay,
          x2: px, y2: py,
          color: areaColor + '40'
        });

        const pTasks = tasks.filter(t => t.projectId === proj.id);
        const pMemories = memories.filter(m => m.tags?.includes(proj.id) || m.tags?.includes(area.id)); 
        const pCaptures = captures.filter(c => pTasks.some(t => t.sourceCaptureId === c.id));
        
        const items = [...pTasks.map(t => ({...t, _type: 'task'})), ...pMemories.map(m => ({...m, _type: 'memory'})), ...pCaptures.map(c => ({...c, _type: 'capture'}))];
        const numItems = items.length;

        items.forEach((rawItem, k) => {
           const item = rawItem as any;
           const iSpread = 1.0;
           const iOffset = numItems > 1 ? (k / (numItems - 1)) * iSpread - (iSpread / 2) : 0;
           const iAngle = projAngle + iOffset;
           
           const ix = CENTER_X + itemRadius * Math.cos(iAngle);
           const iy = CENTER_Y + itemRadius * Math.sin(iAngle);

           let icon: any = 'ellipse';
           let title = '';
           if (item._type === 'task') { icon = 'checkbox'; title = item.title; }
           if (item._type === 'memory') { icon = 'git-commit'; title = item.content; }
           if (item._type === 'capture') { icon = 'mic'; title = item.summary || 'Voice Note'; }

           newNodes.push({
             id: `item_${item.id}_${k}`,
             type: item._type as any,
             title: title,
             color: areaColor,
             x: ix,
             y: iy,
             icon,
             size: 36,
             data: item
           });

           newEdges.push({
             id: `edge_proj_${proj.id}_item_${item.id}_${k}`,
             x1: px, y1: py,
             x2: ix, y2: iy,
             color: areaColor + '20'
           });
        });
      });
    });

    // 2. Global Uncategorized Items (Raw Captures & Journals) orbiting ATLAS directly
    const rawCaptures = captures.filter(c => c.status !== 'processed');
    const globalNodes = [...rawCaptures.map(c => ({...c, _type: 'capture'})), ...reviews.map(r => ({...r, _type: 'review'}))];
    const numGlobal = globalNodes.length;
    
    globalNodes.forEach((rawNode, g) => {
        const node = rawNode as any;
        // Orbit them tightly around the center node on a very small radius (120)
        const gAngle = (g / numGlobal) * 2 * Math.PI;
        const gx = CENTER_X + 130 * Math.cos(gAngle);
        const gy = CENTER_Y + 130 * Math.sin(gAngle);

        let icon: any = 'ellipse';
        let title = '';
        if (node._type === 'capture') { icon = 'mic'; title = node.summary || 'Raw Voice Note'; }
        if (node._type === 'review') { icon = 'journal'; title = node.journalContent; }

        newNodes.push({
          id: `global_${node.id}_${g}`,
          type: node._type as any,
          title: title,
          color: colors.foreground,
          x: gx,
          y: gy,
          icon,
          size: 32,
          data: node
        });

        newEdges.push({
          id: `edge_root_global_${node.id}_${g}`,
          x1: CENTER_X, y1: CENTER_Y,
          x2: gx, y2: gy,
          color: colors.border
        });
    });

    return { nodes: newNodes, edges: newEdges };
  }, [lifeAreas, projects, tasks, memories, captures, reviews, colors]);

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const handleSynthesize = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsSynthesizing(true);
    setTimeout(() => {
      setIsSynthesizing(false);
      alert('Atlas Synthesis: Your core clusters are stable, but you have several unprocessed raw captures drifting near the center of your graph.');
    }, 2000);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>The Nexus</Text>
        </View>
        <Pressable 
          onPress={handleSynthesize} 
          disabled={isSynthesizing}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary + '20', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 }}
        >
          <Ionicons name="sparkles" size={14} color={colors.primary} />
          <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>
            {isSynthesizing ? 'Synthesizing...' : 'Synthesize'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.canvasContainer}>
         <Animated.View 
            {...panResponder.panHandlers}
            style={[
              { width: MAP_SIZE, height: MAP_SIZE, position: 'absolute' },
              { transform: [{ translateX: pan.x }, { translateY: pan.y }] }
            ]}
         >
              {/* Draw Edges */}
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                 <Svg height={MAP_SIZE} width={MAP_SIZE}>
                   {edges.map(e => (
                     <Line 
                       key={e.id}
                       x1={e.x1} y1={e.y1}
                       x2={e.x2} y2={e.y2}
                       stroke={e.color}
                       strokeWidth={e.color.includes('60') ? 3 : e.color.includes('40') ? 2 : 1}
                     />
                   ))}
                 </Svg>
              </View>

              {/* Draw Nodes */}
              {nodes.map(node => (
                <Pressable
                  key={node.id}
                  onPressIn={() => {
                    // Slight haptic on touch down for responsiveness
                    Haptics.selectionAsync();
                  }}
                  onPress={() => {
                    setSelectedNode(node);
                  }}
                  style={{
                    position: 'absolute',
                    left: node.x - node.size / 2,
                    top: node.y - node.size / 2,
                    width: node.size,
                    height: node.size,
                    borderRadius: node.size / 2,
                    backgroundColor: node.type === 'center' ? node.color : colors.card,
                    borderWidth: 2,
                    borderColor: node.color,
                    alignItems: 'center',
                    justifyContent: 'center',
                    shadowColor: node.color,
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.3,
                    shadowRadius: 8,
                    elevation: 5,
                    zIndex: node.type === 'center' ? 100 : 1,
                  }}
                >
                  <Ionicons name={node.icon} size={node.size * 0.45} color={node.type === 'center' ? '#000' : node.color} />
                </Pressable>
              ))}
         </Animated.View>
      </View>

      {/* Node Detail Inspector */}
      {selectedNode && (
        <View style={[styles.inspector, { backgroundColor: colors.card, borderColor: selectedNode.color }]}>
           <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
             <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
               <Ionicons name={selectedNode.icon} size={16} color={selectedNode.color} />
               <Text style={{ color: selectedNode.color, fontFamily: 'Inter_600SemiBold', fontSize: 12, textTransform: 'uppercase' }}>
                 {selectedNode.type}
               </Text>
             </View>
             <Pressable onPress={() => setSelectedNode(null)} hitSlop={10}>
               <Ionicons name="close" size={20} color={colors.mutedForeground} />
             </Pressable>
           </View>
           <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium', fontSize: 16 }}>
             {selectedNode.title}
           </Text>
        </View>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    zIndex: 10,
  },
  backBtn: { padding: 4, marginLeft: -4 },
  headerTitle: { fontSize: 18, fontFamily: 'Inter_700Bold', letterSpacing: 0.5 },
  canvasContainer: {
    flex: 1,
    overflow: 'hidden',
  },
  inspector: {
    position: 'absolute',
    bottom: 40,
    left: 20,
    right: 20,
    padding: 20,
    borderRadius: 20,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
    zIndex: 200,
  }
});

