import * as Lucide from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
const aliases: Record<string, string> = { 'bar-chart-3': 'ChartNoAxesColumnIncreasing', 'file-bar-chart': 'FileChartColumnIncreasing', 'home': 'House' };
export function resolveIcon(name: string): LucideIcon {
  const key = aliases[name] ?? name.split('-').map(x => x.charAt(0).toUpperCase()+x.slice(1)).join('');
  return (Lucide as unknown as Record<string, LucideIcon>)[key] ?? Lucide.Circle;
}
