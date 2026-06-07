import type { Equipment, ExerciseCategory, MuscleGroup } from '@/db/schema';

export interface SeedExercise {
  name: string;
  muscleGroup: MuscleGroup;
  equipment: Equipment;
  category: ExerciseCategory;
  instructions: string;
}

/**
 * Exercise library seeded on first launch (88 exercises across 8 muscle
 * groups). Names are unique so routine templates can reference them by name.
 */
export const EXERCISE_SEED: SeedExercise[] = [
  // ----- Chest -----
  { name: 'Bench Press', muscleGroup: 'chest', equipment: 'barbell', category: 'compound', instructions: 'Lower the bar to mid-chest, then press up until your arms are extended.' },
  { name: 'Incline DB Press', muscleGroup: 'chest', equipment: 'dumbbell', category: 'compound', instructions: 'On a 30° incline, press the dumbbells from shoulder level to overhead.' },
  { name: 'Cable Fly', muscleGroup: 'chest', equipment: 'cable', category: 'isolation', instructions: 'With a slight elbow bend, bring the handles together in front of your chest.' },
  { name: 'Dips', muscleGroup: 'chest', equipment: 'bodyweight', category: 'compound', instructions: 'Lower until your elbows reach 90°, leaning forward to bias the chest, then press up.' },
  { name: 'Push-up', muscleGroup: 'chest', equipment: 'bodyweight', category: 'compound', instructions: 'Keep a straight line head to heels; lower your chest to the floor and press up.' },
  { name: 'Decline Bench Press', muscleGroup: 'chest', equipment: 'barbell', category: 'compound', instructions: 'On a decline bench, lower the bar to the lower chest and press up.' },
  { name: 'Pec Deck', muscleGroup: 'chest', equipment: 'machine', category: 'isolation', instructions: 'Squeeze the pads together in front of your chest, controlling the return.' },
  { name: 'Low Cable Fly', muscleGroup: 'chest', equipment: 'cable', category: 'isolation', instructions: 'From low pulleys, sweep the handles up and together toward your upper chest.' },
  { name: 'Chest Dip', muscleGroup: 'chest', equipment: 'bodyweight', category: 'compound', instructions: 'Lean your torso forward and flare the elbows slightly to load the chest.' },
  { name: 'Landmine Press', muscleGroup: 'chest', equipment: 'barbell', category: 'compound', instructions: 'Press the landmine bar up and slightly inward from your shoulder.' },
  { name: 'Incline Barbell Press', muscleGroup: 'chest', equipment: 'barbell', category: 'compound', instructions: 'On an incline, lower the bar to the upper chest and press up.' },
  { name: 'Machine Chest Press', muscleGroup: 'chest', equipment: 'machine', category: 'compound', instructions: 'Press the handles forward until your arms extend, then control back to the chest.' },

  // ----- Back -----
  { name: 'Deadlift', muscleGroup: 'back', equipment: 'barbell', category: 'compound', instructions: 'Hinge at the hips with a neutral spine and drive the floor away to stand tall.' },
  { name: 'Pull-up', muscleGroup: 'back', equipment: 'bodyweight', category: 'compound', instructions: 'From a dead hang, pull your chin over the bar, then lower under control.' },
  { name: 'Barbell Row', muscleGroup: 'back', equipment: 'barbell', category: 'compound', instructions: 'Hinge to ~45° and row the bar to your lower ribs, squeezing the back.' },
  { name: 'Seated Cable Row', muscleGroup: 'back', equipment: 'cable', category: 'compound', instructions: 'Pull the handle to your stomach, driving the elbows back with a tall chest.' },
  { name: 'Lat Pulldown', muscleGroup: 'back', equipment: 'cable', category: 'compound', instructions: 'Pull the bar to your upper chest, leading with the elbows.' },
  { name: 'T-Bar Row', muscleGroup: 'back', equipment: 'barbell', category: 'compound', instructions: 'Hinge over the bar and row it to your chest, squeezing the lats.' },
  { name: 'Single-arm DB Row', muscleGroup: 'back', equipment: 'dumbbell', category: 'compound', instructions: 'Braced on a bench, row the dumbbell to your hip.' },
  { name: 'Face Pull', muscleGroup: 'back', equipment: 'cable', category: 'isolation', instructions: 'Pull the rope to your face, flaring the elbows high to hit the rear delts.' },
  { name: 'Shrugs', muscleGroup: 'back', equipment: 'dumbbell', category: 'isolation', instructions: 'Elevate your shoulders straight up toward your ears and pause.' },
  { name: 'Rack Pull', muscleGroup: 'back', equipment: 'barbell', category: 'compound', instructions: 'From pins at knee height, pull to lockout to overload the upper back.' },
  { name: 'Pendlay Row', muscleGroup: 'back', equipment: 'barbell', category: 'compound', instructions: 'From a dead stop on the floor, explosively row the bar to your chest.' },
  { name: 'Chest-supported Row', muscleGroup: 'back', equipment: 'machine', category: 'compound', instructions: 'Chest on the pad, row the handles back and squeeze the shoulder blades.' },
  { name: 'Inverted Row', muscleGroup: 'back', equipment: 'bodyweight', category: 'compound', instructions: 'Hang under a fixed bar and pull your chest up to it.' },
  { name: 'Straight-arm Pulldown', muscleGroup: 'back', equipment: 'cable', category: 'isolation', instructions: 'With straight arms, sweep the bar down to your thighs using the lats.' },

  // ----- Shoulders -----
  { name: 'Overhead Press', muscleGroup: 'shoulders', equipment: 'barbell', category: 'compound', instructions: 'Press the bar from your shoulders to overhead with ribs down and glutes tight.' },
  { name: 'DB Lateral Raise', muscleGroup: 'shoulders', equipment: 'dumbbell', category: 'isolation', instructions: 'Raise the dumbbells out to your sides to shoulder height, leading with the elbows.' },
  { name: 'Front Raise', muscleGroup: 'shoulders', equipment: 'dumbbell', category: 'isolation', instructions: 'Raise the dumbbells in front of you to shoulder height.' },
  { name: 'Rear Delt Fly', muscleGroup: 'shoulders', equipment: 'dumbbell', category: 'isolation', instructions: 'Hinge over and raise the dumbbells out to your sides, squeezing the rear delts.' },
  { name: 'Arnold Press', muscleGroup: 'shoulders', equipment: 'dumbbell', category: 'compound', instructions: 'Rotate your palms from facing you to forward as you press overhead.' },
  { name: 'Upright Row', muscleGroup: 'shoulders', equipment: 'barbell', category: 'compound', instructions: 'Pull the bar up the front of your body to chest height, elbows leading.' },
  { name: 'Cable Lateral Raise', muscleGroup: 'shoulders', equipment: 'cable', category: 'isolation', instructions: 'Raise the low cable handle out to the side to shoulder height.' },
  { name: 'Machine Lateral Raise', muscleGroup: 'shoulders', equipment: 'machine', category: 'isolation', instructions: 'Drive the pads up and out with your elbows to shoulder height.' },
  { name: 'Push Press', muscleGroup: 'shoulders', equipment: 'barbell', category: 'compound', instructions: 'Use a slight leg dip and drive to launch the bar overhead.' },
  { name: 'Reverse Pec Deck', muscleGroup: 'shoulders', equipment: 'machine', category: 'isolation', instructions: 'Open your arms back and out to target the rear delts.' },

  // ----- Legs -----
  { name: 'Back Squat', muscleGroup: 'legs', equipment: 'barbell', category: 'compound', instructions: 'With the bar on your traps, squat to depth and drive up through mid-foot.' },
  { name: 'Romanian Deadlift', muscleGroup: 'legs', equipment: 'barbell', category: 'compound', instructions: 'Hinge with soft knees, sliding the bar down to mid-shin, then stand.' },
  { name: 'Leg Press', muscleGroup: 'legs', equipment: 'machine', category: 'compound', instructions: 'Lower the sled until your knees reach ~90°, then press without locking out hard.' },
  { name: 'Lunges', muscleGroup: 'legs', equipment: 'dumbbell', category: 'compound', instructions: 'Step forward and lower until both knees are ~90°, then drive back up.' },
  { name: 'Leg Curl', muscleGroup: 'legs', equipment: 'machine', category: 'isolation', instructions: 'Curl the pad toward your glutes, squeezing the hamstrings.' },
  { name: 'Leg Extension', muscleGroup: 'legs', equipment: 'machine', category: 'isolation', instructions: 'Extend your knees to straighten the legs, pausing at the top.' },
  { name: 'Hip Thrust', muscleGroup: 'legs', equipment: 'barbell', category: 'compound', instructions: 'Drive through your heels to extend the hips, squeezing the glutes at the top.' },
  { name: 'Bulgarian Split Squat', muscleGroup: 'legs', equipment: 'dumbbell', category: 'compound', instructions: 'Rear foot elevated, lower straight down on the front leg, then drive up.' },
  { name: 'Calf Raise', muscleGroup: 'legs', equipment: 'machine', category: 'isolation', instructions: 'Rise onto the balls of your feet, pause at the top, then lower fully.' },
  { name: 'Hack Squat', muscleGroup: 'legs', equipment: 'machine', category: 'compound', instructions: 'Lower under the pads to depth, then press through your heels.' },
  { name: 'Goblet Squat', muscleGroup: 'legs', equipment: 'dumbbell', category: 'compound', instructions: 'Hold a dumbbell at your chest and squat between your knees.' },
  { name: 'Step-up', muscleGroup: 'legs', equipment: 'dumbbell', category: 'compound', instructions: 'Drive through the top foot to stand fully on the box, then lower.' },
  { name: 'Front Squat', muscleGroup: 'legs', equipment: 'barbell', category: 'compound', instructions: 'With the bar on your front delts, squat upright to depth and drive up.' },
  { name: 'Sumo Deadlift', muscleGroup: 'legs', equipment: 'barbell', category: 'compound', instructions: 'With a wide stance, grip inside the knees and pull to lockout.' },
  { name: 'Seated Calf Raise', muscleGroup: 'legs', equipment: 'machine', category: 'isolation', instructions: 'Raise the pads with the balls of your feet, biasing the soleus.' },

  // ----- Biceps -----
  { name: 'Barbell Curl', muscleGroup: 'biceps', equipment: 'barbell', category: 'isolation', instructions: 'Curl the bar to shoulder height without swinging the elbows.' },
  { name: 'DB Curl', muscleGroup: 'biceps', equipment: 'dumbbell', category: 'isolation', instructions: 'Curl the dumbbells up, supinating the wrists at the top.' },
  { name: 'Hammer Curl', muscleGroup: 'biceps', equipment: 'dumbbell', category: 'isolation', instructions: 'Curl with a neutral (thumbs-up) grip to hit the brachialis.' },
  { name: 'Preacher Curl', muscleGroup: 'biceps', equipment: 'barbell', category: 'isolation', instructions: 'On the preacher pad, curl the bar through a full range of motion.' },
  { name: 'Cable Curl', muscleGroup: 'biceps', equipment: 'cable', category: 'isolation', instructions: 'Curl the bar with constant cable tension throughout.' },
  { name: 'Concentration Curl', muscleGroup: 'biceps', equipment: 'dumbbell', category: 'isolation', instructions: 'Elbow braced on your thigh, curl the dumbbell with a peak squeeze.' },
  { name: 'Incline DB Curl', muscleGroup: 'biceps', equipment: 'dumbbell', category: 'isolation', instructions: 'Reclined on an incline, curl the dumbbells for a deep stretch.' },
  { name: 'Spider Curl', muscleGroup: 'biceps', equipment: 'dumbbell', category: 'isolation', instructions: 'Chest on an incline pad, curl with your arms hanging straight down.' },

  // ----- Triceps -----
  { name: 'Close-grip Bench Press', muscleGroup: 'triceps', equipment: 'barbell', category: 'compound', instructions: 'With a shoulder-width grip, press the bar focusing on the triceps.' },
  { name: 'Tricep Pushdown', muscleGroup: 'triceps', equipment: 'cable', category: 'isolation', instructions: 'Push the bar down to lockout, keeping your elbows pinned to your sides.' },
  { name: 'Skull Crusher', muscleGroup: 'triceps', equipment: 'barbell', category: 'isolation', instructions: 'Lower the bar to your forehead by bending the elbows, then extend.' },
  { name: 'Overhead Tricep Extension', muscleGroup: 'triceps', equipment: 'dumbbell', category: 'isolation', instructions: 'Lower the weight behind your head, then extend the arms overhead.' },
  { name: 'Tricep Dips', muscleGroup: 'triceps', equipment: 'bodyweight', category: 'compound', instructions: 'Keep your torso upright and lower until elbows reach 90°, then press up.' },
  { name: 'Tricep Kickback', muscleGroup: 'triceps', equipment: 'dumbbell', category: 'isolation', instructions: 'Hinge over and extend the dumbbell back to straighten the arm.' },
  { name: 'Rope Pushdown', muscleGroup: 'triceps', equipment: 'cable', category: 'isolation', instructions: 'Push the rope down and apart at the bottom for a full contraction.' },
  { name: 'Diamond Push-up', muscleGroup: 'triceps', equipment: 'bodyweight', category: 'compound', instructions: 'Hands together under your chest; lower and press to load the triceps.' },

  // ----- Core -----
  { name: 'Plank', muscleGroup: 'core', equipment: 'bodyweight', category: 'isolation', instructions: 'Hold a straight line on your forearms, bracing your abs and glutes.' },
  { name: 'Crunch', muscleGroup: 'core', equipment: 'bodyweight', category: 'isolation', instructions: 'Curl your shoulders off the floor, contracting the abs.' },
  { name: 'Leg Raise', muscleGroup: 'core', equipment: 'bodyweight', category: 'isolation', instructions: 'Lying flat, raise straight legs to vertical, then lower slowly.' },
  { name: 'Russian Twist', muscleGroup: 'core', equipment: 'bodyweight', category: 'isolation', instructions: 'Rotate your torso side to side with your feet off the floor.' },
  { name: 'Cable Crunch', muscleGroup: 'core', equipment: 'cable', category: 'isolation', instructions: 'Kneel and crunch your elbows toward your knees against the cable.' },
  { name: 'Ab Wheel', muscleGroup: 'core', equipment: 'bodyweight', category: 'compound', instructions: 'Roll out as far as you can control, then pull back with the abs.' },
  { name: 'Hanging Knee Raise', muscleGroup: 'core', equipment: 'bodyweight', category: 'isolation', instructions: 'Hanging from a bar, raise your knees toward your chest.' },
  { name: 'Side Plank', muscleGroup: 'core', equipment: 'bodyweight', category: 'isolation', instructions: 'Hold a straight line on one forearm with your hips stacked and lifted.' },
  { name: 'Bicycle Crunch', muscleGroup: 'core', equipment: 'bodyweight', category: 'isolation', instructions: 'Alternate elbow to opposite knee in a pedaling motion.' },
  { name: 'Mountain Climbers', muscleGroup: 'core', equipment: 'bodyweight', category: 'cardio', instructions: 'In a plank, drive your knees toward your chest in a running motion.' },
  { name: 'Dead Bug', muscleGroup: 'core', equipment: 'bodyweight', category: 'isolation', instructions: 'Lower opposite arm and leg while keeping your lower back flat.' },

  // ----- Cardio -----
  { name: 'Running', muscleGroup: 'cardio', equipment: 'bodyweight', category: 'cardio', instructions: 'Maintain a steady pace; track your time and distance.' },
  { name: 'Cycling', muscleGroup: 'cardio', equipment: 'machine', category: 'cardio', instructions: 'Pedal at a steady cadence or alternate intervals.' },
  { name: 'Rowing', muscleGroup: 'cardio', equipment: 'machine', category: 'cardio', instructions: 'Drive with the legs, then pull with the back and arms.' },
  { name: 'Jump Rope', muscleGroup: 'cardio', equipment: 'bodyweight', category: 'cardio', instructions: 'Maintain a steady bounce, turning the rope from your wrists.' },
  { name: 'Stair Climber', muscleGroup: 'cardio', equipment: 'machine', category: 'cardio', instructions: 'Step at a steady pace, standing tall.' },
  { name: 'Swimming', muscleGroup: 'cardio', equipment: 'bodyweight', category: 'cardio', instructions: 'Swim laps at a steady, sustainable effort.' },
  { name: 'HIIT', muscleGroup: 'cardio', equipment: 'bodyweight', category: 'cardio', instructions: 'Alternate hard efforts with short recovery periods.' },
  { name: 'Walking', muscleGroup: 'cardio', equipment: 'bodyweight', category: 'cardio', instructions: 'Walk at a brisk pace; track your steps and time.' },
  { name: 'Elliptical', muscleGroup: 'cardio', equipment: 'machine', category: 'cardio', instructions: 'Stride at a steady pace using both arms and legs.' },
  { name: 'Battle Ropes', muscleGroup: 'cardio', equipment: 'other', category: 'cardio', instructions: 'Make powerful waves with the ropes in short, intense bursts.' },
];
