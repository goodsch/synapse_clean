# Production Service Validation Report
**Generated:** 2025-10-01 16:51:12

## ❌ PostgreSQL - FAILED
- **Status:** ❌ Connection Failed

## ✅ Neo4j HTTP - PORT OPEN
- **Status:** ✅ Port Open
- **Address:** localhost:7474

## ✅ Neo4j Bolt - PORT OPEN
- **Status:** ✅ Port Open
- **Address:** localhost:7687

## ✅ Redis - PORT OPEN
- **Status:** ✅ Port Open
- **Address:** localhost:6381

## ⚠️ Qdrant API - CONNECTION FAILED
- **Status:** Connection Failed
- **URL:** http://localhost:6334/health

## ✅ Cortex API - HEALTHY
- **Status:** ✅ Online
- **HTTP Code:** 200
- **Response Time:** 20ms
- **URL:** http://localhost:8000/health

## ✅ Neural API - HEALTHY
- **Status:** ✅ Online
- **HTTP Code:** 200
- **Response Time:** 11ms
- **URL:** http://localhost:8001/health

## ✅ NeuroGarden - HEALTHY
- **Status:** ✅ Online
- **HTTP Code:** 200
- **Response Time:** 10ms
- **URL:** http://localhost:5173

## ✅ Main App - HEALTHY
- **Status:** ✅ Online
- **HTTP Code:** 200
- **Response Time:** 13ms
- **URL:** http://localhost:3000/health

---

## Summary

- **Total Services:** 9
- **Failures:** 2
- **Warnings:** 0
- **Overall Status:** ⚠️ SOME SERVICES DOWN

---

**Validation completed at:** 2025-10-01 16:51:12
