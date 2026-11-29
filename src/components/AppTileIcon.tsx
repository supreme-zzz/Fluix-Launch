import React from 'react';
import {
  BookOpen,
  Calculator,
  Camera,
  Clock,
  CloudSun,
  Compass,
  FileText,
  Folder,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Music,
  Phone,
  Shield,
  Terminal,
  Wallet,
} from 'lucide-react';
import {
  ElementColors,
  IconPackStyle,
  IconShape,
  LauncherApp,
} from '../types/fluix';
import { hexToRgba } from '../data/fluixDefaults';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  Phone,
  MessageSquare,
  Compass,
  Camera,
  Mail,
  Calendar: Clock,
  FileText,
  Music,
  Image: ImageIcon,
  MapPin,
  Clock,
  CloudSun,
  Terminal,
  BookOpen,
  Folder,
  Calculator,
  Shield,
  Wallet,
  KeyRound,
  Lock,
};

// Re-map Calendar cleanly
import { Calendar as CalendarIcon } from 'lucide-react';
ICON_MAP.Calendar = CalendarIcon;

interface AppTileIconProps {
  app: LauncherApp;
  iconPack: IconPackStyle;
  iconShape: IconShape;
  elementColors: ElementColors;
  size?: number;
  isDarkSurface?: boolean;
}

export function getShapeStyles(shape: IconShape): React.CSSProperties {
  switch (shape) {
    case 'Circle':
      return { borderRadius: '9999px' };
    case 'Sharp':
      return { borderRadius: '4px' };
    case 'Teardrop':
      return { borderRadius: '50% 50% 6px 50%' };
    case 'Hexagon':
      return {
        clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)',
      };
    case 'Squircle':
    default:
      return { borderRadius: '26%' };
  }
}

export const AppTileIcon: React.FC<AppTileIconProps> = ({
  app,
  iconPack,
  iconShape,
  elementColors,
  size = 48,
  isDarkSurface = true,
}) => {
  const IconComp = ICON_MAP[app.iconName] || Compass;
  const shapeStyle = getShapeStyles(iconShape);

  let background = '';
  let color = '';
  let border = '';

  if (iconPack === 'Fluix Mono') {
    background = isDarkSurface
      ? hexToRgba(elementColors.icons, 0.14)
      : hexToRgba(elementColors.icons, 0.08);
    color = elementColors.icons;
    border = `1px solid ${hexToRgba(elementColors.borders, 0.85)}`;
  } else if (iconPack === 'Outline Minimal') {
    background = 'transparent';
    color = elementColors.icons;
    border = `1.5px solid ${hexToRgba(elementColors.icons, 0.72)}`;
  } else if (iconPack === 'Solid Contrast') {
    background = elementColors.icons;
    color = isDarkSurface ? '#09090B' : '#FFFFFF';
    border = `1px solid ${hexToRgba(elementColors.borders, 0.4)}`;
  } else {
    // Adaptive Native
    background = app.adaptiveColor;
    color = '#FFFFFF';
    border = '1px solid rgba(255,255,255,0.16)';
  }

  const iconSizePx = Math.round(size * 0.44);

  if (app.nativeIconUrl) {
    const filterStyle =
      iconPack === 'Adaptive'
        ? 'none'
        : iconPack === 'Solid Contrast'
        ? 'grayscale(100%) contrast(150%)'
        : 'grayscale(100%) contrast(115%)';

    return (
      <div
        style={{
          width: size,
          height: size,
          background:
            iconPack === 'Outline Minimal' ? 'transparent' : background,
          border: iconShape === 'Hexagon' ? 'none' : border,
          ...shapeStyle,
        }}
        className="flex items-center justify-center overflow-hidden transition-transform duration-150 select-none shrink-0"
      >
        <img
          src={app.nativeIconUrl}
          alt={app.name}
          draggable={false}
          style={{ filter: filterStyle }}
          className="w-[74%] h-[74%] object-contain pointer-events-none"
        />
      </div>
    );
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        background,
        color,
        border: iconShape === 'Hexagon' ? 'none' : border,
        ...shapeStyle,
      }}
      className="flex items-center justify-center transition-transform duration-150 select-none shrink-0"
    >
      <div style={{ width: iconSizePx, height: iconSizePx }} className="flex items-center justify-center">
        <IconComp
          className="w-full h-full"
          strokeWidth={iconPack === 'Outline Minimal' ? 1.65 : 1.9}
        />
      </div>
    </div>
  );
};
