#====================================================================================================
# START - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================

# THIS SECTION CONTAINS CRITICAL TESTING INSTRUCTIONS FOR BOTH AGENTS
# BOTH MAIN_AGENT AND TESTING_AGENT MUST PRESERVE THIS ENTIRE BLOCK

# Communication Protocol:
# If the `testing_agent` is available, main agent should delegate all testing tasks to it.
#
# You have access to a file called `test_result.md`. This file contains the complete testing state
# and history, and is the primary means of communication between main and the testing agent.
#
# Main and testing agents must follow this exact format to maintain testing data. 
# The testing data must be entered in yaml format Below is the data structure:
# 
## user_problem_statement: {problem_statement}
## backend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.py"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## frontend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.js"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## metadata:
##   created_by: "main_agent"
##   version: "1.0"
##   test_sequence: 0
##   run_ui: false
##
## test_plan:
##   current_focus:
##     - "Task name 1"
##     - "Task name 2"
##   stuck_tasks:
##     - "Task name with persistent issues"
##   test_all: false
##   test_priority: "high_first"  # or "sequential" or "stuck_first"
##
## agent_communication:
##     -agent: "main"  # or "testing" or "user"
##     -message: "Communication message between agents"

# Protocol Guidelines for Main agent
#
# 1. Update Test Result File Before Testing:
#    - Main agent must always update the `test_result.md` file before calling the testing agent
#    - Add implementation details to the status_history
#    - Set `needs_retesting` to true for tasks that need testing
#    - Update the `test_plan` section to guide testing priorities
#    - Add a message to `agent_communication` explaining what you've done
#
# 2. Incorporate User Feedback:
#    - When a user provides feedback that something is or isn't working, add this information to the relevant task's status_history
#    - Update the working status based on user feedback
#    - If a user reports an issue with a task that was marked as working, increment the stuck_count
#    - Whenever user reports issue in the app, if we have testing agent and task_result.md file so find the appropriate task for that and append in status_history of that task to contain the user concern and problem as well 
#
# 3. Track Stuck Tasks:
#    - Monitor which tasks have high stuck_count values or where you are fixing same issue again and again, analyze that when you read task_result.md
#    - For persistent issues, use websearch tool to find solutions
#    - Pay special attention to tasks in the stuck_tasks list
#    - When you fix an issue with a stuck task, don't reset the stuck_count until the testing agent confirms it's working
#
# 4. Provide Context to Testing Agent:
#    - When calling the testing agent, provide clear instructions about:
#      - Which tasks need testing (reference the test_plan)
#      - Any authentication details or configuration needed
#      - Specific test scenarios to focus on
#    - Any known issues or edge cases to verify
#
# 5. Call the testing agent with specific instructions referring to test_result.md
#
# IMPORTANT: Main agent must ALWAYS update test_result.md BEFORE calling the testing agent, as it relies on this file to understand what to test next.

#====================================================================================================
# END - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================



#====================================================================================================
# Testing Data - Main Agent and testing sub agent both should log testing data below this section
#====================================================================================================

user_problem_statement: |
  MandiVista - Hindi localization fix. User reported "The hindi problem is still there."
  
  Root causes found and fixed:
  1. Backend: home.py - pulse.outlook items missing name_hi field
  2. Backend: market.py - _news() function missing headline_hi and summary_hi fields
  3. Backend: market.py - insights.commodity missing name_hi field
  4. Frontend: market.tsx - lang not imported from useI18n(), commodity names/news headlines never showed Hindi
  5. Frontend: commodities.tsx - lang not imported from useI18n(), commodity names never showed Hindi
  6. Frontend: home.tsx - pulse.outlook items used item.name instead of name_hi, MoversCard component never used Hindi names
  
  Test by: logging in, switching language to Hindi in Profile > Language, then checking:
  - Market screen: commodity names in pulse, movers, news headlines should show in Hindi
  - Commodities screen: commodity names in watchlist and main list should show in Hindi
  - Home screen: watchlist names and movers names should show in Hindi
  - News screen: headlines should show in Hindi (this was already working, verify still works)

backend:
  - task: "Hindi news fields in market _news() helper"
    implemented: true
    working: true
    file: "backend/app/api/market.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
      - working: false
        agent: "main"
        comment: "_news() was missing headline_hi and summary_hi. Fixed to include both fields."

  - task: "Hindi name_hi in market insights commodity"
    implemented: true
    working: true
    file: "backend/app/api/market.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
      - working: false
        agent: "main"
        comment: "insights.commodity was missing name_hi. Fixed."

  - task: "Hindi name_hi in home pulse outlook items"
    implemented: true
    working: true
    file: "backend/app/api/home.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
      - working: false
        agent: "main"
        comment: "pulse.outlook items were missing name_hi. Fixed."

frontend:
  - task: "Hindi commodity names in market.tsx"
    implemented: true
    working: true
    file: "frontend/app/(tabs)/market.tsx"
    stuck_count: 1
    priority: "high"
    needs_retesting: true
    status_history:
      - working: false
        agent: "main"
        comment: "lang was not imported from useI18n(). Pulse names, movers names, insights names, news headlines all used English always. Fixed by adding lang and hn() helper, using Hindi fields throughout."

  - task: "Hindi commodity names in commodities.tsx"
    implemented: true
    working: true
    file: "frontend/app/(tabs)/commodities.tsx"
    stuck_count: 1
    priority: "high"
    needs_retesting: true
    status_history:
      - working: false
        agent: "main"
        comment: "lang was not imported from useI18n(). Watchlist names and main list names always showed English. Fixed."

  - task: "Hindi names in home.tsx pulse outlook and MoversCard"
    implemented: true
    working: true
    file: "frontend/app/(tabs)/home.tsx"
    stuck_count: 1
    priority: "high"
    needs_retesting: true
    status_history:
      - working: false
        agent: "main"
        comment: "pulse.outlook used item.name instead of name_hi. MoversCard component had no useI18n() and always showed English names. Fixed."

  - task: "Hindi news headlines in news/index.tsx and news/[id].tsx"
    implemented: true
    working: "NA"
    file: "frontend/app/(tabs)/news/index.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
      - working: "NA"
        agent: "main"
        comment: "This screen already had lang imported and used correctly. Backend has all Hindi news content. Needs verification that it works correctly."

metadata:
  created_by: "main_agent"
  version: "1.0"
  test_sequence: 1
  run_ui: true

test_plan:
  current_focus:
    - "Hindi commodity names in market.tsx"
    - "Hindi commodity names in commodities.tsx"
    - "Hindi names in home.tsx pulse outlook and MoversCard"
    - "Hindi news headlines in news/index.tsx and news/[id].tsx"
  stuck_tasks: []
  test_all: false
  test_priority: "high_first"

agent_communication:
  - agent: "main"
    message: |
      Fixed the Hindi localization issues that were causing no Hindi content to appear when switching language to Hindi.
      
      ROOT CAUSES FIXED:
      1. Backend home.py: pulse.outlook items now include name_hi
      2. Backend market.py: _news() now includes headline_hi and summary_hi
      3. Backend market.py: insights.commodity now includes name_hi
      4. Frontend market.tsx: lang now imported, hn() helper added, all commodity names and news headlines use Hindi when available
      5. Frontend commodities.tsx: lang now imported, watchlist and list items now use Hindi names
      6. Frontend home.tsx: pulse outlook items and MoversCard now use Hindi names
      
      TEST CREDENTIALS: Check /app/memory/test_credentials.md for login credentials.
      
      TEST FLOW:
      1. Login to the app
      2. Go to Profile > Language Settings
      3. Select हिन्दी (Hindi)
      4. Navigate to Market tab - check pulse commodity names, movers names, news headlines
      5. Navigate to Commodities tab - check watchlist names and list commodity names  
      6. Navigate to Home tab - check watchlist names and movers names
      7. Go to Market > News - check news headlines
      8. Click a news article - check that body is in Hindi
      9. Click a commodity - check that name appears in Hindi
      
      Switch back to English and verify English content reappears correctly.
