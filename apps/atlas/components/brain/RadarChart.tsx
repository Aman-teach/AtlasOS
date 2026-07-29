import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Svg, { Polygon, Line, Text as SvgText, Circle } from 'react-native-svg';
import { useColors } from '@/hooks/useColors';
import { DynamicLifeArea } from '@/hooks/useDynamicMomentum';

interface RadarChartProps {
  areas: DynamicLifeArea[];
}

export function RadarChart({ areas }: RadarChartProps) {
  const colors = useColors();
  
  // Ensure we have exactly 5 areas (or pad if needed, but Atlas has exactly 5)
  // Order them consistently
  const orderedNames = ['Business', 'Craft', 'Health', 'Learning', 'Mind'];
  const orderedAreas = orderedNames.map(
    name => areas.find(a => a.name === name) || { name, dynamicMomentum: 0, id: name } as DynamicLifeArea
  );

  const windowWidth = Dimensions.get('window').width;
  const size = Math.min(windowWidth - 32, 350); // Cap at 350 for web/tablets
  const center = size / 2;
  const radius = (size / 2) - 40; // Leave room for labels
  const levels = 5;

  const points = orderedAreas.map((_, i) => {
    // Start at top (-PI/2) and go clockwise
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / orderedAreas.length;
    return {
      angle,
      x: center + radius * Math.cos(angle),
      y: center + radius * Math.sin(angle)
    };
  });

  // Calculate the path for the data polygon
  const dataPoints = orderedAreas.map((area, i) => {
    const momentum = Math.max(0, Math.min(100, area.dynamicMomentum));
    const distance = (momentum / 100) * radius;
    const angle = points[i].angle;
    return `${center + distance * Math.cos(angle)},${center + distance * Math.sin(angle)}`;
  }).join(' ');

  // Calculate concentric web polygons
  const webPolygons = Array.from({ length: levels }).map((_, levelIndex) => {
    const levelRadius = (radius / levels) * (levelIndex + 1);
    return points.map(p => {
      return `${center + levelRadius * Math.cos(p.angle)},${center + levelRadius * Math.sin(p.angle)}`;
    }).join(' ');
  });

  const getAreaColor = (name: string) => {
    switch(name) {
      case 'Business': return colors.businessColor;
      case 'Craft': return colors.craftColor;
      case 'Health': return colors.healthColor;
      case 'Mind': return colors.mindColor;
      case 'Learning': return colors.learningColor;
      default: return colors.primary;
    }
  };

  return (
    <View style={styles.container}>
      <Svg width={size} height={size}>
        {/* Draw Web */}
        {webPolygons.map((pointsStr, i) => (
          <Polygon
            key={`web-${i}`}
            points={pointsStr}
            fill="none"
            stroke={colors.primary + '20'}
            strokeWidth={1.5}
          />
        ))}

        {/* Draw Axes */}
        {points.map((p, i) => (
          <Line
            key={`axis-${i}`}
            x1={center}
            y1={center}
            x2={p.x}
            y2={p.y}
            stroke={colors.primary + '15'}
            strokeWidth={1.5}
          />
        ))}

        {/* Draw Data Polygon */}
        <Polygon
          points={dataPoints}
          fill={colors.primary}
          fillOpacity={0.15}
          stroke={colors.primary}
          strokeWidth={3}
        />

        {/* Draw Data Points (Dots) */}
        {orderedAreas.map((area, i) => {
          const momentum = Math.max(0, Math.min(100, area.dynamicMomentum));
          const distance = (momentum / 100) * radius;
          const angle = points[i].angle;
          const px = center + distance * Math.cos(angle);
          const py = center + distance * Math.sin(angle);
          return (
            <Circle key={`dot-${i}`} cx={px} cy={py} r={6} fill={getAreaColor(area.name)} stroke={colors.card} strokeWidth={2} />
          );
        })}

        {/* Draw Labels */}
        {points.map((p, i) => {
          const area = orderedAreas[i];
          const color = getAreaColor(area.name);
          // Push text slightly further out
          const textDist = radius + 22;
          const tx = center + textDist * Math.cos(p.angle);
          const ty = center + textDist * Math.sin(p.angle);
          
          return (
            <SvgText
              key={`label-${i}`}
              x={tx}
              y={ty + 5} // adjust for font baseline
              fill={color}
              fontSize="13"
              fontFamily="Inter_600SemiBold"
              textAnchor="middle"
            >
              {area.name}
            </SvgText>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
  }
});
