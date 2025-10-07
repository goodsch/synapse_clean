#!/usr/bin/env node
/**
 * Frontend-Backend Integration Test
 * Tests connectivity between NeuroGarden frontend and Cortex backend
 */

const axios = require('axios');

const BACKEND_URL = 'http://localhost:8003';
const FRONTEND_URL = 'http://localhost:5173';

async function testBackendConnectivity() {
  console.log('🔍 Testing Backend Connectivity...');
  
  try {
    // Test root endpoint
    const rootResponse = await axios.get(`${BACKEND_URL}/`);
    console.log('✅ Backend root:', rootResponse.data);
    
    // Test health endpoint
    const healthResponse = await axios.get(`${BACKEND_URL}/health`);
    console.log('✅ Backend health:', healthResponse.data);
    
    // Test API endpoints
    const documentsResponse = await axios.get(`${BACKEND_URL}/api/documents`);
    console.log('✅ Documents API:', documentsResponse.data);
    
    const knowledgeResponse = await axios.get(`${BACKEND_URL}/api/knowledge/graph`);
    console.log('✅ Knowledge Graph API:', knowledgeResponse.data.nodes?.length || 0, 'nodes');
    
    return true;
  } catch (error) {
    console.error('❌ Backend connectivity failed:', error.message);
    return false;
  }
}

async function testFrontendConnectivity() {
  console.log('🔍 Testing Frontend Connectivity...');
  
  try {
    const response = await axios.get(FRONTEND_URL);
    console.log('✅ Frontend accessible:', response.status === 200);
    return true;
  } catch (error) {
    console.error('❌ Frontend connectivity failed:', error.message);
    return false;
  }
}

async function testAPIIntegration() {
  console.log('🔍 Testing API Integration...');
  
  try {
    // Test document upload
    const uploadData = {
      title: "Test Document",
      content: "This is a test document for integration testing.",
      source: "integration-test"
    };
    
    const uploadResponse = await axios.post(`${BACKEND_URL}/api/ingest/text`, uploadData);
    console.log('✅ Document upload:', uploadResponse.data);
    
    // Test document retrieval
    const documentsResponse = await axios.get(`${BACKEND_URL}/api/documents`);
    console.log('✅ Document list:', documentsResponse.data.total, 'documents');
    
    // Test search
    const searchResponse = await axios.get(`${BACKEND_URL}/api/search?q=test`);
    console.log('✅ Search API:', searchResponse.data.count, 'results');
    
    return true;
  } catch (error) {
    console.error('❌ API integration failed:', error.message);
    return false;
  }
}

async function runIntegrationTests() {
  console.log('🚀 Starting NeuroGarden Integration Tests\n');
  
  const backendOk = await testBackendConnectivity();
  console.log('');
  
  const frontendOk = await testFrontendConnectivity();
  console.log('');
  
  if (backendOk) {
    await testAPIIntegration();
    console.log('');
  }
  
  console.log('📊 Integration Test Summary:');
  console.log(`Backend: ${backendOk ? '✅ WORKING' : '❌ FAILED'}`);
  console.log(`Frontend: ${frontendOk ? '✅ WORKING' : '❌ FAILED'}`);
  console.log(`Integration: ${backendOk && frontendOk ? '✅ READY' : '❌ NEEDS WORK'}`);
  
  if (backendOk && frontendOk) {
    console.log('\n🎉 NeuroGarden frontend-backend integration is working!');
    console.log(`Frontend: ${FRONTEND_URL}`);
    console.log(`Backend API: ${BACKEND_URL}/docs`);
  } else {
    console.log('\n🔧 Integration issues detected. Check logs above.');
  }
}

// Run the tests
runIntegrationTests().catch(console.error);