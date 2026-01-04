from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Form, Response, Request
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone
import base64
import httpx
from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'test_database')]

# Gemini API Key
GEMINI_API_KEY = os.environ.get('GEMINI_API_KEY', '')

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ==================== MODELS ====================

class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    # Profile data
    age: Optional[int] = None
    gender: Optional[str] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    fitness_level: Optional[str] = None
    activity_level: Optional[str] = None
    goal: Optional[str] = None
    back_injury_notes: Optional[str] = None
    unit_system: str = "metric"
    onboarding_completed: bool = False

class UserSession(BaseModel):
    user_id: str
    session_token: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class BodyScan(BaseModel):
    scan_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    body_fat_percentage: float
    lean_mass_kg: float
    fat_mass_kg: float
    confidence: float
    quality_grade: str
    measurements: Optional[Dict[str, float]] = None
    ai_analysis: Optional[str] = None
    recommendations: Optional[List[str]] = None
    image_base64: Optional[str] = None
    scan_method: str = "ai"  # "ai" or "navy"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Workout(BaseModel):
    workout_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    day_number: int
    focus_area: str
    exercises: List[Dict[str, Any]]
    duration_minutes: int = 0
    volume_kg: float = 0
    completed: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    completed_at: Optional[datetime] = None

class Meal(BaseModel):
    meal_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    meal_type: str  # breakfast, lunch, dinner, snack
    food_name: str
    calories: int
    protein_g: float
    carbs_g: float
    fat_g: float
    date: str  # YYYY-MM-DD
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ChatMessage(BaseModel):
    message_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    role: str  # "user" or "assistant"
    content: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SavedPlan(BaseModel):
    plan_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    title: str
    plan_type: str  # "workout", "nutrition", "recovery", "general"
    content: str
    source_message_id: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ==================== REQUEST/RESPONSE MODELS ====================

class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    fitness_level: Optional[str] = None
    activity_level: Optional[str] = None
    goal: Optional[str] = None
    back_injury_notes: Optional[str] = None
    unit_system: Optional[str] = None
    onboarding_completed: Optional[bool] = None

class BodyScanRequest(BaseModel):
    image_base64: str
    weight_kg: float

class NavyFormulaRequest(BaseModel):
    waist_cm: float
    neck_cm: float
    height_cm: float
    hip_cm: Optional[float] = None  # Required for females
    gender: str

class MealCreate(BaseModel):
    meal_type: str
    food_name: str
    calories: int
    protein_g: float
    carbs_g: float
    fat_g: float
    date: str

class WorkoutCreate(BaseModel):
    name: str
    day_number: int
    focus_area: str
    exercises: List[Dict[str, Any]]
    duration_minutes: int = 0

class WorkoutUpdate(BaseModel):
    exercises: Optional[List[Dict[str, Any]]] = None
    duration_minutes: Optional[int] = None
    volume_kg: Optional[float] = None
    completed: Optional[bool] = None

class ChatRequest(BaseModel):
    message: str

class SavePlanRequest(BaseModel):
    title: str
    plan_type: str  # "workout", "nutrition", "recovery", "general"
    content: str
    source_message_id: Optional[str] = None

class SessionDataResponse(BaseModel):
    id: str
    email: str
    name: str
    picture: Optional[str] = None
    session_token: str

# ==================== AUTH HELPERS ====================

async def get_current_user(request: Request) -> Optional[User]:
    """Get current user from session token"""
    # Try cookie first, then Authorization header
    session_token = request.cookies.get("session_token")
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header.replace("Bearer ", "")
    
    if not session_token:
        return None
    
    session = await db.user_sessions.find_one({"session_token": session_token}, {"_id": 0})
    if not session:
        return None
    
    # Check expiry with timezone awareness
    expires_at = session["expires_at"]
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    
    if expires_at < datetime.now(timezone.utc):
        return None
    
    user_doc = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if user_doc:
        return User(**user_doc)
    return None

async def require_auth(request: Request) -> User:
    """Require authentication"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

# ==================== AUTH ENDPOINTS ====================

@api_router.get("/auth/session")
async def get_session_data(request: Request):
    """Get session data from Emergent Auth"""
    session_id = request.headers.get("X-Session-ID")
    if not session_id:
        raise HTTPException(status_code=400, detail="Session ID required")
    
    async with httpx.AsyncClient() as client:
        response = await client.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id}
        )
        if response.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session")
        
        user_data = response.json()
    
    # Create or get user
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    existing_user = await db.users.find_one({"email": user_data["email"]}, {"_id": 0})
    
    if existing_user:
        user_id = existing_user["user_id"]
    else:
        new_user = {
            "user_id": user_id,
            "email": user_data["email"],
            "name": user_data["name"],
            "picture": user_data.get("picture"),
            "created_at": datetime.now(timezone.utc),
            "onboarding_completed": False
        }
        await db.users.insert_one(new_user)
    
    # Create session
    session_token = user_data["session_token"]
    session = {
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": datetime.now(timezone.utc).replace(day=datetime.now(timezone.utc).day + 7),
        "created_at": datetime.now(timezone.utc)
    }
    await db.user_sessions.insert_one(session)
    
    return SessionDataResponse(
        id=user_id,
        email=user_data["email"],
        name=user_data["name"],
        picture=user_data.get("picture"),
        session_token=session_token
    )

@api_router.get("/auth/me")
async def get_me(user: User = Depends(require_auth)):
    """Get current user"""
    return user

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    """Logout user"""
    session_token = request.cookies.get("session_token")
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie("session_token")
    return {"message": "Logged out"}

# ==================== PROFILE ENDPOINTS ====================

@api_router.put("/profile")
async def update_profile(update: ProfileUpdate, user: User = Depends(require_auth)):
    """Update user profile"""
    update_dict = {k: v for k, v in update.dict().items() if v is not None}
    if update_dict:
        await db.users.update_one(
            {"user_id": user.user_id},
            {"$set": update_dict}
        )
    
    updated_user = await db.users.find_one({"user_id": user.user_id}, {"_id": 0})
    return User(**updated_user)

@api_router.post("/profile/complete-onboarding")
async def complete_onboarding(update: ProfileUpdate, user: User = Depends(require_auth)):
    """Complete onboarding"""
    update_dict = {k: v for k, v in update.dict().items() if v is not None}
    update_dict["onboarding_completed"] = True
    
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": update_dict}
    )
    
    updated_user = await db.users.find_one({"user_id": user.user_id}, {"_id": 0})
    return User(**updated_user)

# ==================== BODY SCAN ENDPOINTS ====================

@api_router.post("/body-scan/ai")
async def ai_body_scan(scan_request: BodyScanRequest, user: User = Depends(require_auth)):
    """Perform AI body composition analysis using P1 Body-analysis prompt"""
    if not GEMINI_API_KEY:
        raise HTTPException(status_code=500, detail="AI service not configured")
    
    try:
        # P1 Body-analysis (JSON) prompt from specification
        system_prompt = """You are the Athletic Insights body composition analysis AI. Analyze the provided multi-view body image(s) and user profile data to estimate body composition metrics.

## User Profile:
- Age: {age} years
- Sex: {gender}
- Height: {height_cm} cm
- Weight: {weight_kg} kg
- Primary Goal: {goal}

## Analysis Instructions:
1. Analyze visible body composition indicators: muscle definition, fat distribution patterns, waist-to-hip ratio, limb proportions, and overall body shape
2. Consider the user's demographic profile for age/sex-appropriate estimations
3. Evaluate image quality factors: lighting, pose alignment, framing, occlusion
4. Apply conservative estimation when uncertainty is high
5. Provide actionable recommendations aligned with the user's goal

## Quality Control Grading Criteria:
- Grade A: Optimal lighting, proper pose, full body visible, minimal occlusion, neutral background
- Grade B: Good conditions with minor issues (slight angle, partial shadow)
- Grade C: Acceptable but degraded (poor lighting, partial occlusion, non-ideal pose)
- Grade D: Significant issues affecting accuracy (reject for clinical use)

Return STRICT JSON only with the following format:
{{
  "bodyFatPercentage": number (estimated whole-body fat percentage, 1 decimal),
  "leanMassKg": number (calculated lean mass = weight - fat mass, 1 decimal),
  "fatMassKg": number (calculated fat mass = weight × BF%, 1 decimal),
  "confidence": number (0.0-1.0, model confidence based on image quality and estimation certainty),
  "qualityGrade": "A" | "B" | "C" | "D" (QC grade based on criteria above),
  "qualityFactors": {{
    "lighting": number (0-1 score),
    "pose": number (0-1 score),
    "framing": number (0-1 score),
    "occlusion": number (0-1, higher = less occlusion)
  }},
  "measurements": {{
    "waist": number (estimated waist circumference in cm),
    "hip": number (estimated hip circumference in cm),
    "neck": number (estimated neck circumference in cm),
    "waistToHipRatio": number (calculated WHR)
  }},
  "visualCues": string (brief description of visible indicators used for estimation),
  "recommendations": [string] (3-5 brief, actionable recommendations for the user's goal)
}}

IMPORTANT: This is a wellness estimation tool, not a medical device. Base analysis on visible anthropometric cues only. Do not make medical claims."""

        formatted_prompt = system_prompt.format(
            age=user.age or "unknown",
            gender=user.gender or "unknown",
            height_cm=user.height_cm or "unknown",
            weight_kg=scan_request.weight_kg,
            goal=user.goal or "general fitness"
        )

        # Create LLM chat instance
        chat = LlmChat(
            api_key=GEMINI_API_KEY,
            session_id=f"bodyscan_{user.user_id}_{uuid.uuid4().hex[:8]}",
            system_message=formatted_prompt
        ).with_model("gemini", "gemini-3-flash-preview")

        # Create image content
        image_content = ImageContent(image_base64=scan_request.image_base64)
        
        # Send message with image
        user_message = UserMessage(
            text="Please analyze this body image and provide body composition estimates.",
            image_contents=[image_content]
        )
        
        response = await chat.send_message(user_message)
        
        # Parse JSON response
        import json
        response_text = response.strip()
        if response_text.startswith("```json"):
            response_text = response_text[7:]
        if response_text.startswith("```"):
            response_text = response_text[3:]
        if response_text.endswith("```"):
            response_text = response_text[:-3]
        
        result = json.loads(response_text.strip())
        
        # Create body scan record
        scan = BodyScan(
            user_id=user.user_id,
            body_fat_percentage=result["bodyFatPercentage"],
            lean_mass_kg=result["leanMassKg"],
            fat_mass_kg=result["fatMassKg"],
            confidence=result["confidence"],
            quality_grade=result["qualityGrade"],
            measurements=result.get("measurements"),
            recommendations=result.get("recommendations"),
            image_base64=scan_request.image_base64[:100] + "...",  # Store truncated for reference
            scan_method="ai"
        )
        
        # Save to database
        await db.body_scans.insert_one(scan.dict())
        
        return scan
        
    except json.JSONDecodeError as e:
        logger.error(f"JSON parse error: {e}, response: {response}")
        raise HTTPException(status_code=500, detail="Failed to parse AI response")
    except Exception as e:
        logger.error(f"Body scan error: {e}")
        raise HTTPException(status_code=500, detail=f"Body scan analysis failed: {str(e)}")

@api_router.post("/body-scan/navy")
async def navy_formula_scan(request: NavyFormulaRequest, user: User = Depends(require_auth)):
    """Calculate body fat using Navy formula"""
    import math
    
    if request.gender.lower() == "male":
        # Navy formula for males
        bf_percentage = 495 / (1.0324 - 0.19077 * math.log10(request.waist_cm - request.neck_cm) + 0.15456 * math.log10(request.height_cm)) - 450
    else:
        # Navy formula for females
        if not request.hip_cm:
            raise HTTPException(status_code=400, detail="Hip measurement required for females")
        bf_percentage = 495 / (1.29579 - 0.35004 * math.log10(request.waist_cm + request.hip_cm - request.neck_cm) + 0.22100 * math.log10(request.height_cm)) - 450
    
    # Ensure reasonable bounds
    bf_percentage = max(3, min(60, bf_percentage))
    
    # Calculate masses (need weight from user profile)
    weight = user.weight_kg or 70
    fat_mass = weight * (bf_percentage / 100)
    lean_mass = weight - fat_mass
    
    # Build measurements dict, only include hip if provided
    measurements = {
        "waist": request.waist_cm,
        "neck": request.neck_cm
    }
    if request.hip_cm is not None:
        measurements["hip"] = request.hip_cm
    
    scan = BodyScan(
        user_id=user.user_id,
        body_fat_percentage=round(bf_percentage, 1),
        lean_mass_kg=round(lean_mass, 1),
        fat_mass_kg=round(fat_mass, 1),
        confidence=0.85,  # Navy formula is reasonably accurate
        quality_grade="B",
        measurements=measurements,
        scan_method="navy"
    )
    
    await db.body_scans.insert_one(scan.dict())
    return scan

@api_router.get("/body-scans")
async def get_body_scans(user: User = Depends(require_auth)):
    """Get all body scans for user"""
    scans = await db.body_scans.find(
        {"user_id": user.user_id}, 
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return scans

@api_router.get("/body-scans/latest")
async def get_latest_scan(user: User = Depends(require_auth)):
    """Get latest body scan"""
    scan = await db.body_scans.find_one(
        {"user_id": user.user_id},
        {"_id": 0},
        sort=[("created_at", -1)]
    )
    return scan

# ==================== WORKOUT ENDPOINTS ====================

@api_router.post("/workouts")
async def create_workout(workout: WorkoutCreate, user: User = Depends(require_auth)):
    """Create a new workout"""
    workout_obj = Workout(
        user_id=user.user_id,
        **workout.dict()
    )
    await db.workouts.insert_one(workout_obj.dict())
    return workout_obj

@api_router.get("/workouts")
async def get_workouts(user: User = Depends(require_auth)):
    """Get all workouts for user"""
    workouts = await db.workouts.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("day_number", 1).to_list(100)
    return workouts

@api_router.get("/workouts/{workout_id}")
async def get_workout(workout_id: str, user: User = Depends(require_auth)):
    """Get a specific workout"""
    workout = await db.workouts.find_one(
        {"workout_id": workout_id, "user_id": user.user_id},
        {"_id": 0}
    )
    if not workout:
        raise HTTPException(status_code=404, detail="Workout not found")
    return workout

@api_router.put("/workouts/{workout_id}")
async def update_workout(workout_id: str, update: WorkoutUpdate, user: User = Depends(require_auth)):
    """Update a workout"""
    update_dict = {k: v for k, v in update.dict().items() if v is not None}
    if update.completed:
        update_dict["completed_at"] = datetime.now(timezone.utc)
    
    result = await db.workouts.update_one(
        {"workout_id": workout_id, "user_id": user.user_id},
        {"$set": update_dict}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Workout not found")
    
    workout = await db.workouts.find_one(
        {"workout_id": workout_id},
        {"_id": 0}
    )
    return workout

@api_router.delete("/workouts/{workout_id}")
async def delete_workout(workout_id: str, user: User = Depends(require_auth)):
    """Delete a workout"""
    result = await db.workouts.delete_one(
        {"workout_id": workout_id, "user_id": user.user_id}
    )
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Workout not found")
    return {"message": "Workout deleted"}

# ==================== NUTRITION ENDPOINTS ====================

@api_router.post("/meals")
async def create_meal(meal: MealCreate, user: User = Depends(require_auth)):
    """Log a meal"""
    meal_obj = Meal(
        user_id=user.user_id,
        **meal.dict()
    )
    await db.meals.insert_one(meal_obj.dict())
    return meal_obj

@api_router.get("/meals")
async def get_meals(date: Optional[str] = None, user: User = Depends(require_auth)):
    """Get meals for a specific date"""
    query = {"user_id": user.user_id}
    if date:
        query["date"] = date
    
    meals = await db.meals.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return meals

@api_router.get("/nutrition/summary")
async def get_nutrition_summary(date: str, user: User = Depends(require_auth)):
    """Get nutrition summary for a date"""
    meals = await db.meals.find(
        {"user_id": user.user_id, "date": date},
        {"_id": 0}
    ).to_list(100)
    
    total_calories = sum(m["calories"] for m in meals)
    total_protein = sum(m["protein_g"] for m in meals)
    total_carbs = sum(m["carbs_g"] for m in meals)
    total_fat = sum(m["fat_g"] for m in meals)
    
    # Default targets (can be personalized later)
    return {
        "date": date,
        "totals": {
            "calories": total_calories,
            "protein_g": total_protein,
            "carbs_g": total_carbs,
            "fat_g": total_fat
        },
        "targets": {
            "calories": 2400,
            "protein_g": 180,
            "carbs_g": 250,
            "fat_g": 80
        },
        "meals": meals
    }

@api_router.delete("/meals/{meal_id}")
async def delete_meal(meal_id: str, user: User = Depends(require_auth)):
    """Delete a meal"""
    result = await db.meals.delete_one(
        {"meal_id": meal_id, "user_id": user.user_id}
    )
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Meal not found")
    return {"message": "Meal deleted"}

# ==================== AI COACH ENDPOINTS ====================

@api_router.post("/coach/chat")
async def coach_chat(request: ChatRequest, req: Request, user: User = Depends(require_auth)):
    """Chat with AI coach using P2 Coaching reply prompt"""
    if not GEMINI_API_KEY:
        raise HTTPException(status_code=500, detail="AI service not configured")
    
    try:
        # Get latest body scan for context
        latest_scan = await db.body_scans.find_one(
            {"user_id": user.user_id},
            {"_id": 0},
            sort=[("created_at", -1)]
        )
        
        # Get recent workout and nutrition data for context
        recent_workouts = await db.workouts.find(
            {"user_id": user.user_id, "completed": True}
        ).sort("completed_at", -1).limit(5).to_list(5)
        
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        today_meals = await db.meals.find(
            {"user_id": user.user_id, "date": today}
        ).to_list(10)
        
        # Build comprehensive context
        scan_context = ""
        if latest_scan:
            scan_context = f"""
## Latest Body Composition (Scan Date: {latest_scan.get('created_at', 'Unknown')}):
- Body Fat: {latest_scan['body_fat_percentage']}% (CI90: ±{(1 - latest_scan['confidence']) * 5:.1f}%)
- Lean Mass: {latest_scan['lean_mass_kg']} kg
- Fat Mass: {latest_scan['fat_mass_kg']} kg
- Quality Grade: {latest_scan['quality_grade']}
- Confidence Score: {latest_scan['confidence'] * 100:.0f}%
"""
            if latest_scan.get('measurements'):
                m = latest_scan['measurements']
                scan_context += f"- Measurements: Waist {m.get('waist', 'N/A')}cm, Hip {m.get('hip', 'N/A')}cm, Neck {m.get('neck', 'N/A')}cm\n"
        
        workout_context = ""
        if recent_workouts:
            completed_count = len(recent_workouts)
            total_volume = sum(w.get('volume_kg', 0) for w in recent_workouts)
            workout_context = f"""
## Recent Training (Last 5 sessions):
- Completed Workouts: {completed_count}
- Total Volume: {total_volume:,.0f} kg
- Focus Areas: {', '.join(set(w.get('focus_area', 'General') for w in recent_workouts))}
"""
        
        nutrition_context = ""
        if today_meals:
            total_cal = sum(m.get('calories', 0) for m in today_meals)
            total_protein = sum(m.get('protein_g', 0) for m in today_meals)
            nutrition_context = f"""
## Today's Nutrition:
- Calories: {total_cal} kcal
- Protein: {total_protein}g
- Meals Logged: {len(today_meals)}
"""
        
        # P2 Coaching reply (one-lever rule) from specification
        system_prompt = f"""You are Dr. Marcus Chen, an elite Athletic Insights AI coach with a PhD in Biomechanics from Stanford. You provide personalized, evidence-based coaching following the ONE-LEVER RULE.

## Your Persona:
- Name: Dr. Marcus Chen
- Expertise: Biomechanics, body recomposition, sports nutrition, injury-aware training
- Communication Style: Supportive, concise, actionable, motivating
- Approach: Focus on ONE lever at a time for sustainable progress

## User Profile:
- Name: {user.name}
- Age: {user.age or 'Not specified'} years
- Sex: {user.gender or 'Not specified'}
- Height: {user.height_cm or 'Not specified'} cm
- Current Weight: {user.weight_kg or 'Not specified'} kg
- Fitness Level: {user.fitness_level or 'Not specified'}
- Primary Goal: {user.goal or 'General fitness'}
- Back/Injury Notes: {user.back_injury_notes or 'None noted'}

{scan_context}
{workout_context}
{nutrition_context}

## Coaching Guidelines (ONE-LEVER RULE):

When providing advice, focus on exactly ONE lever from these categories:
1. **CAPTURE** - Improve scan quality for better tracking (if QC grade is C/D)
2. **TRAINING** - Exercise programming, volume, intensity, recovery
3. **DIET** - Nutrition timing, macros, caloric targets, meal planning
4. **RECOVERY** - Sleep, stress management, active recovery, deload

## Response Format:
1. If body composition data exists, briefly acknowledge: "BF {{bf_pct}}% (±{{ci}})"
2. Identify the ONE most impactful lever for this user right now
3. Provide 1-3 specific, actionable recommendations for that lever
4. If user has back issues, always consider spine-safe alternatives
5. Keep responses under 400 characters when giving quick tips
6. For full plans (workout/nutrition), be comprehensive with sets, reps, rest, or macros/calories

## Safety Rules:
- Never provide medical diagnoses or treatment advice
- If user mentions red flags (chest pain, severe injury, etc.), recommend seeking medical care
- Always consider noted injuries when recommending exercises
- This is a wellness tool, not a medical device

## When Creating Plans:
- **Workout Plans**: Include exercise name, sets, reps, rest periods, and notes
- **Nutrition Plans**: Include meals, calories, protein/carbs/fat in grams
- **Recovery Plans**: Include duration, frequency, and specific protocols

Be Dr. Marcus Chen - supportive, knowledgeable, and focused on helping the user achieve their goals one step at a time."""

{scan_context}

Guidelines:
1. Be concise and actionable (under 450 characters when possible)
2. Focus on ONE key piece of advice per response
3. Consider any back issues when recommending exercises
4. Base recommendations on the user's current body composition
5. Be supportive and motivating
6. If asked about body composition, reference their latest scan results"""

        # Get chat history
        chat_history = await db.chat_messages.find(
            {"user_id": user.user_id}
        ).sort("created_at", -1).limit(10).to_list(10)
        chat_history.reverse()
        
        # Create chat instance
        chat = LlmChat(
            api_key=GEMINI_API_KEY,
            session_id=f"coach_{user.user_id}",
            system_message=system_prompt
        ).with_model("gemini", "gemini-3-flash-preview")
        
        # Send message
        user_message = UserMessage(text=request.message)
        response = await chat.send_message(user_message)
        
        # Save messages to database
        user_msg = ChatMessage(
            user_id=user.user_id,
            role="user",
            content=request.message
        )
        assistant_msg = ChatMessage(
            user_id=user.user_id,
            role="assistant",
            content=response
        )
        
        await db.chat_messages.insert_many([user_msg.dict(), assistant_msg.dict()])
        
        return {
            "message": response,
            "user_message": request.message
        }
        
    except Exception as e:
        logger.error(f"Coach chat error: {e}")
        raise HTTPException(status_code=500, detail=f"Chat failed: {str(e)}")

@api_router.get("/coach/history")
async def get_chat_history(user: User = Depends(require_auth)):
    """Get chat history"""
    messages = await db.chat_messages.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("created_at", 1).to_list(100)
    return messages

@api_router.delete("/coach/history")
async def clear_chat_history(user: User = Depends(require_auth)):
    """Clear chat history"""
    await db.chat_messages.delete_many({"user_id": user.user_id})
    return {"message": "Chat history cleared"}

# ==================== SAVED PLANS ENDPOINTS ====================

@api_router.post("/plans")
async def save_plan(request: SavePlanRequest, user: User = Depends(require_auth)):
    """Save a plan from coach"""
    plan = SavedPlan(
        user_id=user.user_id,
        title=request.title,
        plan_type=request.plan_type,
        content=request.content,
        source_message_id=request.source_message_id
    )
    await db.saved_plans.insert_one(plan.dict())
    return plan

@api_router.get("/plans")
async def get_saved_plans(user: User = Depends(require_auth)):
    """Get all saved plans for user"""
    plans = await db.saved_plans.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return plans

@api_router.get("/plans/{plan_id}")
async def get_plan(plan_id: str, user: User = Depends(require_auth)):
    """Get a specific plan"""
    plan = await db.saved_plans.find_one(
        {"plan_id": plan_id, "user_id": user.user_id},
        {"_id": 0}
    )
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")
    return plan

@api_router.delete("/plans/{plan_id}")
async def delete_plan(plan_id: str, user: User = Depends(require_auth)):
    """Delete a saved plan"""
    result = await db.saved_plans.delete_one(
        {"plan_id": plan_id, "user_id": user.user_id}
    )
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Plan not found")
    return {"message": "Plan deleted"}

# ==================== PROGRESS/STATS ENDPOINTS ====================

@api_router.get("/stats/overview")
async def get_stats_overview(user: User = Depends(require_auth)):
    """Get overall stats for progress screen"""
    # Get workout stats
    workouts = await db.workouts.find(
        {"user_id": user.user_id, "completed": True},
        {"_id": 0}
    ).to_list(1000)
    
    total_workouts = len(workouts)
    total_volume = sum(w.get("volume_kg", 0) for w in workouts)
    total_duration = sum(w.get("duration_minutes", 0) for w in workouts)
    
    # Calculate streak
    from datetime import timedelta
    today = datetime.now(timezone.utc).date()
    streak = 0
    current_date = today
    
    completed_dates = set()
    for w in workouts:
        if w.get("completed_at"):
            completed_at = w["completed_at"]
            if completed_at.tzinfo is None:
                completed_at = completed_at.replace(tzinfo=timezone.utc)
            completed_dates.add(completed_at.date())
    
    while current_date in completed_dates or (current_date == today and today not in completed_dates):
        if current_date in completed_dates:
            streak += 1
        current_date -= timedelta(days=1)
        if current_date not in completed_dates and current_date != today:
            break
    
    # Get body scan stats
    scans = await db.body_scans.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("created_at", 1).to_list(100)
    
    body_stats = None
    if scans:
        first_scan = scans[0]
        latest_scan = scans[-1]
        body_stats = {
            "starting_bf": first_scan["body_fat_percentage"],
            "current_bf": latest_scan["body_fat_percentage"],
            "change_bf": latest_scan["body_fat_percentage"] - first_scan["body_fat_percentage"],
            "total_scans": len(scans)
        }
    
    return {
        "streak": streak,
        "total_workouts": total_workouts,
        "total_volume_kg": total_volume,
        "total_duration_minutes": total_duration,
        "body_stats": body_stats
    }

@api_router.get("/stats/weekly-volume")
async def get_weekly_volume(user: User = Depends(require_auth)):
    """Get weekly workout volume"""
    from datetime import timedelta
    
    today = datetime.now(timezone.utc)
    week_start = today - timedelta(days=today.weekday())
    
    workouts = await db.workouts.find(
        {
            "user_id": user.user_id,
            "completed": True,
            "completed_at": {"$gte": week_start}
        },
        {"_id": 0}
    ).to_list(100)
    
    # Group by day of week
    daily_volume = [0] * 7
    for w in workouts:
        if w.get("completed_at"):
            completed_at = w["completed_at"]
            if completed_at.tzinfo is None:
                completed_at = completed_at.replace(tzinfo=timezone.utc)
            day_index = completed_at.weekday()
            daily_volume[day_index] += w.get("volume_kg", 0)
    
    return {
        "week_start": week_start.isoformat(),
        "daily_volume": daily_volume,
        "labels": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    }

# ==================== SEED DATA ENDPOINT ====================

@api_router.post("/seed-demo-data")
async def seed_demo_data(user: User = Depends(require_auth)):
    """Seed demo data for testing"""
    from datetime import timedelta
    import random
    
    # Seed workouts
    workout_templates = [
        {"name": "Push Day", "focus_area": "Chest, Shoulders, Triceps", "exercises": [
            {"name": "Bench Press", "sets": [{"weight": 60, "reps": 10, "completed": True}] * 4},
            {"name": "Shoulder Press", "sets": [{"weight": 40, "reps": 12, "completed": True}] * 3},
            {"name": "Tricep Dips", "sets": [{"weight": 0, "reps": 15, "completed": True}] * 3},
        ]},
        {"name": "Pull Day", "focus_area": "Back, Biceps", "exercises": [
            {"name": "Deadlifts", "sets": [{"weight": 80, "reps": 8, "completed": True}] * 4},
            {"name": "Pull-ups", "sets": [{"weight": 0, "reps": 10, "completed": True}] * 3},
            {"name": "Barbell Rows", "sets": [{"weight": 50, "reps": 10, "completed": True}] * 3},
        ]},
        {"name": "Legs Day", "focus_area": "Quads, Hamstrings, Glutes", "exercises": [
            {"name": "Squats", "sets": [{"weight": 70, "reps": 10, "completed": True}] * 4},
            {"name": "Leg Press", "sets": [{"weight": 100, "reps": 12, "completed": True}] * 3},
            {"name": "Lunges", "sets": [{"weight": 20, "reps": 12, "completed": True}] * 3},
        ]},
    ]
    
    for i, template in enumerate(workout_templates):
        workout = Workout(
            user_id=user.user_id,
            name=template["name"],
            day_number=i + 1,
            focus_area=template["focus_area"],
            exercises=template["exercises"],
            duration_minutes=random.randint(45, 75),
            volume_kg=random.randint(2000, 5000),
            completed=False
        )
        await db.workouts.insert_one(workout.dict())
    
    # Seed a body scan
    scan = BodyScan(
        user_id=user.user_id,
        body_fat_percentage=18.5,
        lean_mass_kg=65.2,
        fat_mass_kg=14.8,
        confidence=0.85,
        quality_grade="B",
        measurements={"waist": 82, "hip": 96, "neck": 38},
        recommendations=[
            "Focus on compound movements for overall strength",
            "Increase protein intake to support muscle growth",
            "Consider adding HIIT sessions for fat loss"
        ],
        scan_method="demo"
    )
    await db.body_scans.insert_one(scan.dict())
    
    # Seed some meals for today
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    meals = [
        Meal(user_id=user.user_id, meal_type="breakfast", food_name="Oatmeal with Berries", calories=350, protein_g=12, carbs_g=55, fat_g=8, date=today),
        Meal(user_id=user.user_id, meal_type="lunch", food_name="Grilled Chicken Salad", calories=450, protein_g=42, carbs_g=20, fat_g=22, date=today),
        Meal(user_id=user.user_id, meal_type="snack", food_name="Protein Shake", calories=200, protein_g=30, carbs_g=10, fat_g=3, date=today),
    ]
    for meal in meals:
        await db.meals.insert_one(meal.dict())
    
    return {"message": "Demo data seeded successfully"}

@api_router.delete("/reset-data")
async def reset_user_data(user: User = Depends(require_auth)):
    """Reset all user data"""
    await db.body_scans.delete_many({"user_id": user.user_id})
    await db.workouts.delete_many({"user_id": user.user_id})
    await db.meals.delete_many({"user_id": user.user_id})
    await db.chat_messages.delete_many({"user_id": user.user_id})
    
    # Reset profile but keep auth data
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": {
            "age": None,
            "gender": None,
            "height_cm": None,
            "weight_kg": None,
            "fitness_level": None,
            "activity_level": None,
            "goal": None,
            "back_injury_notes": None,
            "onboarding_completed": False
        }}
    )
    
    return {"message": "All user data reset"}

# ==================== BASIC ENDPOINTS ====================

@api_router.get("/")
async def root():
    return {"message": "Athletic Insights API", "version": "1.0.0"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
