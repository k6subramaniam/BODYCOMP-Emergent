export interface User {
  user_id: string;
  email: string;
  name: string;
  picture?: string;
  age?: number;
  gender?: string;
  height_cm?: number;
  weight_kg?: number;
  fitness_level?: string;
  activity_level?: string;
  goal?: string;
  back_injury_notes?: string;
  unit_system: string;
  onboarding_completed: boolean;
  created_at: string;
}

export interface BodyScan {
  scan_id: string;
  user_id: string;
  body_fat_percentage: number;
  lean_mass_kg: number;
  fat_mass_kg: number;
  confidence: number;
  quality_grade: string;
  measurements?: {
    waist?: number;
    hip?: number;
    neck?: number;
  };
  ai_analysis?: string;
  recommendations?: string[];
  scan_method: string;
  created_at: string;
}

export interface Workout {
  workout_id: string;
  user_id: string;
  name: string;
  day_number: number;
  focus_area: string;
  exercises: Exercise[];
  duration_minutes: number;
  volume_kg: number;
  completed: boolean;
  created_at: string;
  completed_at?: string;
}

export interface Exercise {
  name: string;
  sets: ExerciseSet[];
}

export interface ExerciseSet {
  weight: number;
  reps: number;
  completed: boolean;
}

export interface Meal {
  meal_id: string;
  user_id: string;
  meal_type: string;
  food_name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  date: string;
  created_at: string;
}

export interface ChatMessage {
  message_id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface SavedPlan {
  plan_id: string;
  user_id: string;
  title: string;
  plan_type: 'workout' | 'nutrition' | 'recovery' | 'general';
  content: string;
  source_message_id?: string;
  created_at: string;
}

export interface NutritionSummary {
  date: string;
  totals: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  };
  targets: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  };
  meals: Meal[];
}

export interface StatsOverview {
  streak: number;
  total_workouts: number;
  total_volume_kg: number;
  total_duration_minutes: number;
  body_stats?: {
    starting_bf: number;
    current_bf: number;
    change_bf: number;
    total_scans: number;
  };
}
