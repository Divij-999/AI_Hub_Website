#!/usr/bin/env python3
"""
Personal AI Hub Backend API Testing Suite
Tests all backend endpoints including health, text improvement, and database operations.
Expected to handle Ollama connection failures gracefully since Ollama is not installed locally.
"""

import requests
import json
import time
import os
from typing import Dict, Any, Optional

class PersonalAIHubTester:
    def __init__(self):
        # Get base URL from environment or use default
        self.base_url = os.getenv('NEXT_PUBLIC_BASE_URL', 'https://aitools-unified-1.preview.emergentagent.com')
        self.api_base = f"{self.base_url}/api"
        self.session = requests.Session()
        self.test_results = []
        
    def log_test(self, test_name: str, success: bool, details: str, response_data: Optional[Dict] = None):
        """Log test results"""
        result = {
            'test': test_name,
            'success': success,
            'details': details,
            'timestamp': time.strftime('%Y-%m-%d %H:%M:%S'),
            'response_data': response_data
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {details}")
        if response_data:
            print(f"   Response: {json.dumps(response_data, indent=2)}")
        print()

    def test_api_root(self):
        """Test /api/ root endpoint - should return API information"""
        try:
            response = self.session.get(f"{self.api_base}/")
            
            if response.status_code == 200:
                data = response.json()
                expected_fields = ['message', 'version', 'endpoints']
                
                if all(field in data for field in expected_fields):
                    endpoints = data.get('endpoints', {})
                    expected_endpoints = ['health', 'text_improve', 'image_caption', 'stories', 'captions']
                    
                    if all(endpoint in str(endpoints) for endpoint in expected_endpoints):
                        self.log_test("API Root Endpoint", True, 
                                    f"API info returned successfully with all expected endpoints", data)
                    else:
                        self.log_test("API Root Endpoint", False, 
                                    f"Missing expected endpoints. Got: {endpoints}", data)
                else:
                    self.log_test("API Root Endpoint", False, 
                                f"Missing expected fields. Got: {list(data.keys())}", data)
            else:
                self.log_test("API Root Endpoint", False, 
                            f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("API Root Endpoint", False, f"Request failed: {str(e)}")

    def test_health_endpoint(self):
        """Test /api/health endpoint - should show system status and Ollama connectivity"""
        try:
            response = self.session.get(f"{self.api_base}/health")
            
            if response.status_code in [200, 500]:  # Both are acceptable for health check
                data = response.json()
                
                # Check required fields
                required_fields = ['status', 'ollama_connected', 'timestamp']
                if all(field in data for field in required_fields):
                    
                    if data['ollama_connected']:
                        # Ollama is connected (unexpected in test environment)
                        self.log_test("Health Endpoint", True, 
                                    "Health check passed - Ollama unexpectedly available", data)
                    else:
                        # Expected: Ollama not connected
                        if 'error' in data and data['status'] == 'unhealthy':
                            self.log_test("Health Endpoint", True, 
                                        "Health check correctly reports Ollama unavailable (expected)", data)
                        else:
                            self.log_test("Health Endpoint", False, 
                                        "Health check format incorrect for Ollama unavailable", data)
                else:
                    self.log_test("Health Endpoint", False, 
                                f"Missing required fields. Got: {list(data.keys())}", data)
            else:
                self.log_test("Health Endpoint", False, 
                            f"Unexpected HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Health Endpoint", False, f"Request failed: {str(e)}")

    def test_text_improve_endpoint(self):
        """Test /api/text/improve endpoint - should handle Ollama unavailability gracefully"""
        test_story = "Once upon a time there was a brave knight who went on adventures."
        
        test_cases = [
            {"text": test_story, "action": "improve"},
            {"text": test_story, "action": "continue"},
            {"text": test_story, "action": "analyze"},
            {"text": test_story}  # Default action
        ]
        
        for i, test_data in enumerate(test_cases):
            try:
                response = self.session.post(
                    f"{self.api_base}/text/improve",
                    json=test_data,
                    headers={'Content-Type': 'application/json'}
                )
                
                action = test_data.get('action', 'default')
                
                if response.status_code == 500:
                    # Expected when Ollama is not available
                    data = response.json()
                    if 'error' in data:
                        self.log_test(f"Text Improve ({action})", True, 
                                    "Correctly handles Ollama unavailability with proper error", data)
                    else:
                        self.log_test(f"Text Improve ({action})", False, 
                                    "Error response missing error field", data)
                        
                elif response.status_code == 200:
                    # Unexpected success (Ollama somehow available)
                    data = response.json()
                    expected_fields = ['id', 'original', 'improved', 'action', 'processing_time', 'model']
                    
                    if all(field in data for field in expected_fields):
                        self.log_test(f"Text Improve ({action})", True, 
                                    "Unexpectedly successful - Ollama available", data)
                    else:
                        self.log_test(f"Text Improve ({action})", False, 
                                    f"Success response missing fields. Got: {list(data.keys())}", data)
                        
                elif response.status_code == 400:
                    # Bad request
                    data = response.json()
                    self.log_test(f"Text Improve ({action})", False, 
                                f"Bad request: {data}", data)
                else:
                    self.log_test(f"Text Improve ({action})", False, 
                                f"Unexpected HTTP {response.status_code}: {response.text}")
                    
            except Exception as e:
                self.log_test(f"Text Improve ({action})", False, f"Request failed: {str(e)}")

    def test_text_improve_validation(self):
        """Test /api/text/improve endpoint validation"""
        try:
            # Test missing text
            response = self.session.post(
                f"{self.api_base}/text/improve",
                json={},
                headers={'Content-Type': 'application/json'}
            )
            
            if response.status_code == 400:
                data = response.json()
                if 'error' in data and 'required' in data['error'].lower():
                    self.log_test("Text Improve Validation", True, 
                                "Correctly validates missing text parameter", data)
                else:
                    self.log_test("Text Improve Validation", False, 
                                "Validation error message incorrect", data)
            else:
                self.log_test("Text Improve Validation", False, 
                            f"Expected 400 for missing text, got {response.status_code}")
                
        except Exception as e:
            self.log_test("Text Improve Validation", False, f"Request failed: {str(e)}")

    def test_stories_endpoint(self):
        """Test /api/stories endpoint for database operations"""
        try:
            response = self.session.get(f"{self.api_base}/stories")
            
            if response.status_code == 200:
                data = response.json()
                
                if 'stories' in data and isinstance(data['stories'], list):
                    self.log_test("Stories Endpoint", True, 
                                f"Successfully retrieved {len(data['stories'])} stories from database", 
                                {'story_count': len(data['stories'])})
                else:
                    self.log_test("Stories Endpoint", False, 
                                "Response missing 'stories' array", data)
            else:
                self.log_test("Stories Endpoint", False, 
                            f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Stories Endpoint", False, f"Request failed: {str(e)}")

    def test_captions_endpoint(self):
        """Test /api/captions endpoint for database operations"""
        try:
            response = self.session.get(f"{self.api_base}/captions")
            
            if response.status_code == 200:
                data = response.json()
                
                if 'captions' in data and isinstance(data['captions'], list):
                    self.log_test("Captions Endpoint", True, 
                                f"Successfully retrieved {len(data['captions'])} captions from database", 
                                {'caption_count': len(data['captions'])})
                else:
                    self.log_test("Captions Endpoint", False, 
                                "Response missing 'captions' array", data)
            else:
                self.log_test("Captions Endpoint", False, 
                            f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Captions Endpoint", False, f"Request failed: {str(e)}")

    def test_mongodb_connectivity(self):
        """Test MongoDB connectivity through API endpoints"""
        # MongoDB connectivity is tested indirectly through stories and captions endpoints
        # This is a summary test
        stories_working = any(t['test'] == 'Stories Endpoint' and t['success'] for t in self.test_results)
        captions_working = any(t['test'] == 'Captions Endpoint' and t['success'] for t in self.test_results)
        
        if stories_working and captions_working:
            self.log_test("MongoDB Connectivity", True, 
                        "Database operations working through both stories and captions endpoints")
        elif stories_working or captions_working:
            self.log_test("MongoDB Connectivity", True, 
                        "Database partially working - one endpoint successful")
        else:
            self.log_test("MongoDB Connectivity", False, 
                        "Database operations failing on both endpoints")

    def test_nonexistent_endpoint(self):
        """Test error handling for non-existent endpoints"""
        try:
            response = self.session.get(f"{self.api_base}/nonexistent")
            
            if response.status_code == 404:
                data = response.json()
                if 'error' in data:
                    self.log_test("404 Error Handling", True, 
                                "Correctly returns 404 for non-existent endpoints", data)
                else:
                    self.log_test("404 Error Handling", False, 
                                "404 response missing error field", data)
            else:
                self.log_test("404 Error Handling", False, 
                            f"Expected 404, got {response.status_code}")
                
        except Exception as e:
            self.log_test("404 Error Handling", False, f"Request failed: {str(e)}")

    def run_all_tests(self):
        """Run all backend tests"""
        print("=" * 80)
        print("PERSONAL AI HUB BACKEND API TESTING SUITE")
        print("=" * 80)
        print(f"Testing API at: {self.api_base}")
        print(f"Expected: Ollama unavailable, MongoDB available")
        print("=" * 80)
        print()
        
        # Core API tests
        self.test_api_root()
        self.test_health_endpoint()
        
        # Text processing tests (will fail gracefully without Ollama)
        self.test_text_improve_endpoint()
        self.test_text_improve_validation()
        
        # Database operation tests
        self.test_stories_endpoint()
        self.test_captions_endpoint()
        self.test_mongodb_connectivity()
        
        # Error handling tests
        self.test_nonexistent_endpoint()
        
        # Summary
        print("=" * 80)
        print("TEST SUMMARY")
        print("=" * 80)
        
        total_tests = len(self.test_results)
        passed_tests = sum(1 for t in self.test_results if t['success'])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"Passed: {passed_tests}")
        print(f"Failed: {failed_tests}")
        print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")
        
        if failed_tests > 0:
            print("\nFAILED TESTS:")
            for test in self.test_results:
                if not test['success']:
                    print(f"  ❌ {test['test']}: {test['details']}")
        
        print("\n" + "=" * 80)
        
        return {
            'total': total_tests,
            'passed': passed_tests,
            'failed': failed_tests,
            'success_rate': (passed_tests/total_tests)*100,
            'results': self.test_results
        }

if __name__ == "__main__":
    tester = PersonalAIHubTester()
    results = tester.run_all_tests()