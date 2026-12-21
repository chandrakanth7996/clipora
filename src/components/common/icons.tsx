import {
  AlertTriangle,
  ChevronDown,
  Download,
  Film,
  Loader2,
  Music,
  Pause,
  Play,
  Plus,
  Redo2,
  Scissors,
  Trash2,
  Type,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  X,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react';

/**
 * One wrapper for every icon so weight and optical size stay consistent.
 * Call sites keep their existing names.
 */
function icon(Component: LucideIcon, name: string) {
  const Wrapped = ({ width = 16, height = 16, strokeWidth = 1.75, ...rest }: LucideProps) => (
    <Component width={width} height={height} strokeWidth={strokeWidth} {...rest} />
  );
  Wrapped.displayName = name;
  return Wrapped;
}

export const UploadIcon = icon(Upload, 'UploadIcon');
export const PlayIcon = icon(Play, 'PlayIcon');
export const PauseIcon = icon(Pause, 'PauseIcon');
export const VolumeIcon = icon(Volume2, 'VolumeIcon');
export const MuteIcon = icon(VolumeX, 'MuteIcon');
export const TrashIcon = icon(Trash2, 'TrashIcon');
export const FilmIcon = icon(Film, 'FilmIcon');
export const PlusIcon = icon(Plus, 'PlusIcon');
export const SpinnerIcon = icon(Loader2, 'SpinnerIcon');
export const AlertIcon = icon(AlertTriangle, 'AlertIcon');
export const DownloadIcon = icon(Download, 'DownloadIcon');
export const XIcon = icon(X, 'XIcon');
export const UndoIcon = icon(Undo2, 'UndoIcon');
export const RedoIcon = icon(Redo2, 'RedoIcon');
export const MusicIcon = icon(Music, 'MusicIcon');
export const ChevronDownIcon = icon(ChevronDown, 'ChevronDownIcon');

export const ScissorsIcon = icon(Scissors, 'ScissorsIcon');
export const TypeIcon = icon(Type, 'TypeIcon');
