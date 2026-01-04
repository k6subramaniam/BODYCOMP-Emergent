#!/usr/bin/env python3
"""
Athletic Insights Backend API Test Suite
Tests all backend endpoints with proper authentication
"""

import requests
import json
import base64
from datetime import datetime
import sys
import os

# Test configuration
BACKEND_URL = "https://bodyanalyze-2.preview.emergentagent.com/api"
SESSION_TOKEN = "test_session_1767559152630"
USER_ID = "user_test_1767559152630"

# Headers for authenticated requests
AUTH_HEADERS = {
    "Authorization": f"Bearer {SESSION_TOKEN}",
    "Content-Type": "application/json"
}

def test_health_endpoints():
    """Test basic health and root endpoints"""
    print("\n=== Testing Health Endpoints ===")
    
    # Test root endpoint
    try:
        response = requests.get(f"{BACKEND_URL}/")
        print(f"GET / - Status: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            print(f"Response: {data}")
            if "message" in data and "Athletic Insights API" in data["message"]:
                print("✅ Root endpoint working correctly")
                return True
            else:
                print("❌ Root endpoint response format incorrect")
                return False
        else:
            print(f"❌ Root endpoint failed: {response.text}")
            return False
    except Exception as e:
        print(f"❌ Root endpoint error: {e}")
        return False
    
    # Test health endpoint
    try:
        response = requests.get(f"{BACKEND_URL}/health")
        print(f"GET /health - Status: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            print(f"Response: {data}")
            if "status" in data and data["status"] == "healthy":
                print("✅ Health endpoint working correctly")
                return True
            else:
                print("❌ Health endpoint response format incorrect")
                return False
        else:
            print(f"❌ Health endpoint failed: {response.text}")
            return False
    except Exception as e:
        print(f"❌ Health endpoint error: {e}")
        return False

def test_auth_endpoints():
    """Test authentication endpoints"""
    print("\n=== Testing Auth Endpoints ===")
    
    # Test GET /auth/me
    try:
        response = requests.get(f"{BACKEND_URL}/auth/me", headers=AUTH_HEADERS)
        print(f"GET /auth/me - Status: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            print(f"User data: {json.dumps(data, indent=2)}")
            if "user_id" in data and data["user_id"] == USER_ID:
                print("✅ Auth /me endpoint working correctly")
                return True
            else:
                print("❌ Auth /me endpoint returned wrong user data")
                return False
        else:
            print(f"❌ Auth /me endpoint failed: {response.text}")
            return False
    except Exception as e:
        print(f"❌ Auth /me endpoint error: {e}")
        return False

def test_profile_endpoints():
    """Test profile management endpoints"""
    print("\n=== Testing Profile Endpoints ===")
    
    # Test PUT /profile
    try:
        profile_update = {
            "age": 32,
            "weight_kg": 82.5,
            "fitness_level": "Advanced",
            "goal": "lose_fat"
        }
        response = requests.put(f"{BACKEND_URL}/profile", 
                              headers=AUTH_HEADERS, 
                              json=profile_update)
        print(f"PUT /profile - Status: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            print(f"Updated profile: {json.dumps(data, indent=2)}")
            if data.get("age") == 32 and data.get("weight_kg") == 82.5:
                print("✅ Profile update endpoint working correctly")
                return True
            else:
                print("❌ Profile update endpoint didn't update correctly")
                return False
        else:
            print(f"❌ Profile update endpoint failed: {response.text}")
            return False
    except Exception as e:
        print(f"❌ Profile update endpoint error: {e}")
        return False

def test_dev_endpoints():
    """Test development endpoints"""
    print("\n=== Testing Dev Endpoints ===")
    
    # Test POST /seed-demo-data
    try:
        response = requests.post(f"{BACKEND_URL}/seed-demo-data", headers=AUTH_HEADERS)
        print(f"POST /seed-demo-data - Status: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            print(f"Seed response: {data}")
            if "message" in data and "seeded successfully" in data["message"]:
                print("✅ Seed demo data endpoint working correctly")
                return True
            else:
                print("❌ Seed demo data endpoint response incorrect")
                return False
        else:
            print(f"❌ Seed demo data endpoint failed: {response.text}")
            return False
    except Exception as e:
        print(f"❌ Seed demo data endpoint error: {e}")
        return False

def test_workout_endpoints():
    """Test workout CRUD endpoints"""
    print("\n=== Testing Workout Endpoints ===")
    
    # Test GET /workouts (should have demo data now)
    try:
        response = requests.get(f"{BACKEND_URL}/workouts", headers=AUTH_HEADERS)
        print(f"GET /workouts - Status: {response.status_code}")
        if response.status_code == 200:
            workouts = response.json()
            print(f"Found {len(workouts)} workouts")
            if len(workouts) > 0:
                print("✅ Get workouts endpoint working correctly")
                workout_id = workouts[0]["workout_id"]
                
                # Test PUT /workouts/{workout_id}
                update_data = {
                    "completed": True,
                    "duration_minutes": 60,
                    "volume_kg": 3500
                }
                update_response = requests.put(f"{BACKEND_URL}/workouts/{workout_id}", 
                                             headers=AUTH_HEADERS, 
                                             json=update_data)
                print(f"PUT /workouts/{workout_id} - Status: {update_response.status_code}")
                if update_response.status_code == 200:
                    updated_workout = update_response.json()
                    if updated_workout.get("completed") == True:
                        print("✅ Update workout endpoint working correctly")
                    else:
                        print("❌ Update workout endpoint didn't update correctly")
                        return False
                else:
                    print(f"❌ Update workout endpoint failed: {update_response.text}")
                    return False
                
                return True
            else:
                print("❌ No workouts found after seeding")
                return False
        else:
            print(f"❌ Get workouts endpoint failed: {response.text}")
            return False
    except Exception as e:
        print(f"❌ Workout endpoints error: {e}")
        return False

def test_nutrition_endpoints():
    """Test nutrition and meal endpoints"""
    print("\n=== Testing Nutrition Endpoints ===")
    
    today = datetime.now().strftime("%Y-%m-%d")
    
    # Test GET /meals for today (should have demo data)
    try:
        response = requests.get(f"{BACKEND_URL}/meals?date={today}", headers=AUTH_HEADERS)
        print(f"GET /meals?date={today} - Status: {response.status_code}")
        if response.status_code == 200:
            meals = response.json()
            print(f"Found {len(meals)} meals for today")
            
            # Test GET /nutrition/summary
            summary_response = requests.get(f"{BACKEND_URL}/nutrition/summary?date={today}", 
                                          headers=AUTH_HEADERS)
            print(f"GET /nutrition/summary?date={today} - Status: {summary_response.status_code}")
            if summary_response.status_code == 200:
                summary = summary_response.json()
                print(f"Nutrition summary: {json.dumps(summary, indent=2)}")
                if "totals" in summary and "targets" in summary:
                    print("✅ Nutrition endpoints working correctly")
                    
                    # Test POST /meals (create new meal)
                    new_meal = {
                        "meal_type": "dinner",
                        "food_name": "Grilled Salmon",
                        "calories": 400,
                        "protein_g": 35,
                        "carbs_g": 5,
                        "fat_g": 25,
                        "date": today
                    }
                    create_response = requests.post(f"{BACKEND_URL}/meals", 
                                                  headers=AUTH_HEADERS, 
                                                  json=new_meal)
                    print(f"POST /meals - Status: {create_response.status_code}")
                    if create_response.status_code == 200:
                        created_meal = create_response.json()
                        print("✅ Create meal endpoint working correctly")
                        return True
                    else:
                        print(f"❌ Create meal endpoint failed: {create_response.text}")
                        return False
                else:
                    print("❌ Nutrition summary format incorrect")
                    return False
            else:
                print(f"❌ Nutrition summary endpoint failed: {summary_response.text}")
                return False
        else:
            print(f"❌ Get meals endpoint failed: {response.text}")
            return False
    except Exception as e:
        print(f"❌ Nutrition endpoints error: {e}")
        return False

def test_body_scan_endpoints():
    """Test body scan endpoints"""
    print("\n=== Testing Body Scan Endpoints ===")
    
    # Test GET /body-scans (should have demo data)
    try:
        response = requests.get(f"{BACKEND_URL}/body-scans", headers=AUTH_HEADERS)
        print(f"GET /body-scans - Status: {response.status_code}")
        if response.status_code == 200:
            scans = response.json()
            print(f"Found {len(scans)} body scans")
            
            # Test GET /body-scans/latest
            latest_response = requests.get(f"{BACKEND_URL}/body-scans/latest", headers=AUTH_HEADERS)
            print(f"GET /body-scans/latest - Status: {latest_response.status_code}")
            if latest_response.status_code == 200:
                latest_scan = latest_response.json()
                if latest_scan and "body_fat_percentage" in latest_scan:
                    print("✅ Body scan retrieval endpoints working correctly")
                    
                    # Test POST /body-scan/navy (Navy formula)
                    navy_data = {
                        "waist_cm": 85,
                        "neck_cm": 38,
                        "height_cm": 178,
                        "gender": "male"
                    }
                    navy_response = requests.post(f"{BACKEND_URL}/body-scan/navy", 
                                                headers=AUTH_HEADERS, 
                                                json=navy_data)
                    print(f"POST /body-scan/navy - Status: {navy_response.status_code}")
                    if navy_response.status_code == 200:
                        navy_scan = navy_response.json()
                        print(f"Navy scan result: {json.dumps(navy_scan, indent=2)}")
                        if "body_fat_percentage" in navy_scan and "scan_method" in navy_scan:
                            print("✅ Navy formula body scan endpoint working correctly")
                            return True
                        else:
                            print("❌ Navy formula response format incorrect")
                            return False
                    else:
                        print(f"❌ Navy formula endpoint failed: {navy_response.text}")
                        return False
                else:
                    print("❌ Latest scan format incorrect")
                    return False
            else:
                print(f"❌ Latest scan endpoint failed: {latest_response.text}")
                return False
        else:
            print(f"❌ Get body scans endpoint failed: {response.text}")
            return False
    except Exception as e:
        print(f"❌ Body scan endpoints error: {e}")
        return False

def test_ai_coach_endpoints():
    """Test AI coach chat endpoints"""
    print("\n=== Testing AI Coach Endpoints ===")
    
    # Test GET /coach/history
    try:
        response = requests.get(f"{BACKEND_URL}/coach/history", headers=AUTH_HEADERS)
        print(f"GET /coach/history - Status: {response.status_code}")
        if response.status_code == 200:
            history = response.json()
            print(f"Found {len(history)} chat messages")
            
            # Test POST /coach/chat
            chat_data = {
                "message": "What's my current body fat percentage and what should I focus on?"
            }
            chat_response = requests.post(f"{BACKEND_URL}/coach/chat", 
                                        headers=AUTH_HEADERS, 
                                        json=chat_data)
            print(f"POST /coach/chat - Status: {chat_response.status_code}")
            if chat_response.status_code == 200:
                chat_result = chat_response.json()
                print(f"AI Coach response: {chat_result.get('message', 'No message')[:100]}...")
                if "message" in chat_result:
                    print("✅ AI Coach chat endpoint working correctly")
                    return True
                else:
                    print("❌ AI Coach chat response format incorrect")
                    return False
            else:
                print(f"❌ AI Coach chat endpoint failed: {chat_response.text}")
                return False
        else:
            print(f"❌ Coach history endpoint failed: {response.text}")
            return False
    except Exception as e:
        print(f"❌ AI Coach endpoints error: {e}")
        return False

def test_stats_endpoints():
    """Test stats and progress endpoints"""
    print("\n=== Testing Stats Endpoints ===")
    
    # Test GET /stats/overview
    try:
        response = requests.get(f"{BACKEND_URL}/stats/overview", headers=AUTH_HEADERS)
        print(f"GET /stats/overview - Status: {response.status_code}")
        if response.status_code == 200:
            stats = response.json()
            print(f"Stats overview: {json.dumps(stats, indent=2)}")
            
            # Test GET /stats/weekly-volume
            volume_response = requests.get(f"{BACKEND_URL}/stats/weekly-volume", headers=AUTH_HEADERS)
            print(f"GET /stats/weekly-volume - Status: {volume_response.status_code}")
            if volume_response.status_code == 200:
                volume_data = volume_response.json()
                print(f"Weekly volume data: {json.dumps(volume_data, indent=2)}")
                if "daily_volume" in volume_data and "labels" in volume_data:
                    print("✅ Stats endpoints working correctly")
                    return True
                else:
                    print("❌ Weekly volume response format incorrect")
                    return False
            else:
                print(f"❌ Weekly volume endpoint failed: {volume_response.text}")
                return False
        else:
            print(f"❌ Stats overview endpoint failed: {response.text}")
            return False
    except Exception as e:
        print(f"❌ Stats endpoints error: {e}")
        return False

def main():
    """Run all backend tests"""
    print("🏃‍♂️ Athletic Insights Backend API Test Suite")
    print(f"Testing against: {BACKEND_URL}")
    print(f"Using session token: {SESSION_TOKEN[:20]}...")
    
    test_results = {}
    
    # Test in priority order (high first)
    print("\n" + "="*50)
    print("HIGH PRIORITY TESTS")
    print("="*50)
    
    test_results["health_endpoints"] = test_health_endpoints()
    test_results["auth_endpoints"] = test_auth_endpoints()
    test_results["profile_endpoints"] = test_profile_endpoints()
    test_results["ai_coach_endpoints"] = test_ai_coach_endpoints()
    
    print("\n" + "="*50)
    print("MEDIUM PRIORITY TESTS")
    print("="*50)
    
    test_results["dev_endpoints"] = test_dev_endpoints()
    test_results["body_scan_endpoints"] = test_body_scan_endpoints()
    test_results["workout_endpoints"] = test_workout_endpoints()
    test_results["nutrition_endpoints"] = test_nutrition_endpoints()
    test_results["stats_endpoints"] = test_stats_endpoints()
    
    # Summary
    print("\n" + "="*50)
    print("TEST SUMMARY")
    print("="*50)
    
    passed = sum(1 for result in test_results.values() if result)
    total = len(test_results)
    
    for test_name, result in test_results.items():
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{test_name}: {status}")
    
    print(f"\nOverall: {passed}/{total} tests passed")
    
    if passed == total:
        print("🎉 All backend tests passed!")
        return True
    else:
        print("⚠️  Some backend tests failed!")
        return False

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)