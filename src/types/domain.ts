export type GoalType = 'fat_loss' | 'recomp' | 'muscle_gain';
export type UnitSystem = 'metric' | 'imperial';
export type PhotoAngle = 'front' | 'side' | 'back';
export type AppTab = 'home' | 'progress' | 'photos' | 'coach';

export interface BodyMeasurements {
  waist?: number; // cm
  chest?: number; // cm
  hips?: number; // cm
  arm?: number; // cm
  thigh?: number; // cm
  neck?: number; // cm
}

export interface CheckInPhotos {
  front?: string;
  side?: string;
  back?: string;
}

export interface CheckIn {
  id: number;
  date: string; // YYYY-MM-DD
  createdAt: number;
  weightKg: number;
  bodyFatPct?: number;
  measurements: BodyMeasurements;
  photos: CheckInPhotos;
  notes?: string;
  energy?: 1 | 2 | 3 | 4 | 5;
}

export interface CheckInDraft {
  id?: number;
  date: string;
  weightKg: number;
  bodyFatPct?: number;
  measurements: BodyMeasurements;
  notes?: string;
  energy?: 1 | 2 | 3 | 4 | 5;
  newPhotos: Partial<Record<PhotoAngle, Blob>>;
  removePhotos: PhotoAngle[];
}

export interface UserProfile {
  id: number;
  email: string;
  name: string;
  goal: GoalType;
  heightCm?: number;
  startWeightKg?: number;
  targetWeightKg?: number;
  units: UnitSystem;
  onboardingCompleted: boolean;
  updatedAt: number;
}

export interface TrendInsightPayload {
  headline: string;
  status: 'on_track' | 'plateau' | 'too_fast' | 'adjust_needed';
  summary: string;
  plateauDetected: boolean;
  plateauReason?: string;
  highlights: string[];
  actionPlan: string[];
}

export interface PhotoAnalysisPayload {
  headline: string;
  visualChanges: string[];
  postureAndSymmetry: string;
  dataCoherence: string;
  nextTwoWeeksFocus: string[];
  encouragement: string;
}

export interface AIReport {
  id: number;
  createdAt: number;
  type: 'trend' | 'photo' | 'comparison';
  title: string;
  relatedCheckinIds: number[];
  trendData?: TrendInsightPayload;
  photoData?: PhotoAnalysisPayload;
}

export interface ChatMessage {
  id: number;
  createdAt: number;
  role: 'user' | 'assistant';
  text: string;
}

export const MEASUREMENT_META: Array<{
  key: keyof BodyMeasurements;
  label: string;
  shortLabel: string;
}> = [
  { key: 'waist', label: 'Cintura', shortLabel: 'Cintura' },
  { key: 'chest', label: 'Pecho', shortLabel: 'Pecho' },
  { key: 'hips', label: 'Cadera', shortLabel: 'Cadera' },
  { key: 'arm', label: 'Brazo', shortLabel: 'Brazo' },
  { key: 'thigh', label: 'Muslo', shortLabel: 'Muslo' },
  { key: 'neck', label: 'Cuello', shortLabel: 'Cuello' }
];

export const PHOTO_ANGLES: Array<{ key: PhotoAngle; label: string; hint: string }> = [
  { key: 'front', label: 'Frente', hint: 'Brazos relajados, buena luz frontal' },
  { key: 'side', label: 'Perfil', hint: 'Postura natural mirando al costado' },
  { key: 'back', label: 'Espalda', hint: 'Hombros relajados, misma distancia' }
];

export const GOAL_LABELS: Record<GoalType, string> = {
  fat_loss: 'Descenso de peso',
  recomp: 'Recomposición corporal',
  muscle_gain: 'Volumen limpio'
};
