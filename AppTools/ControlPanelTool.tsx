import React, { useState, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { PlayerData, ToolProps, LogEntry, AdminMessage, UserRole } from '../types/types';
import { generateId } from '../contexts/utils/gridUtils';
import { useAuth } from '../contexts/AuthContext';
import CustomSelect from '../components/CustomSelect';
import { sounds } from '../utils/sounds';

const LOGS_KEY = 'cloud_logs_v8_stable';
const MESSAGES_KEY = 'cloud_messages_v8_stable';
const SETTINGS_KEY = 'grid_mapper_settings_v1';

// URL Keys
const CLOUD_URL_KEY = 'Data_Hub_cloud_url_v2';
const USER_DB_URL_KEY = 'User_DB_cloud_url_v1';
const LOGS_DB_URL_KEY = 'Logs_DB_cloud_url_v1';
const DS_MANAGER_URL_KEY = 'DS_Manager_cloud_url_v1';

const DEFAULT_CLOUD_URL = 'https://script.google.com/macros/s/AKfycbyHTxvgE8ETtevpy_B8z88dH3FO8AsNbZLf3a1kRg4TP9sKa21TjAvVh7CJUCRo-VvM/exec';
const DEFAULT_LOGS_URL = 'https://script.google.com/macros/s/AKfycbykR6UlfjVMjIB7vW4F_cGfb1qtcwtb5Ne0jzMDxRJXXLiJKOtQ4F2CtU4zMrOgbGvV/exec';
const DEFAULT_USER_DB_URL = 'https://script.google.com/macros/s/AKfycbx0qKopNRw1fMuLpbRWOEalZvzxVK7ledVO9ZgJStsi8aMMk0xPylXv9IP6yBiu9vazOw/exec';
const DEFAULT_DS_MANAGER_URL = 'https://script.google.com/macros/s/AKfycbypZL4Uj5p-TbBRfKKUg0v27I88TlH6u7znJ1r9dQpljtpU1mSCELQwcM3_-QMYbkU3/exec';

// --- SCRIPTS TEMPLATES ---

const DS_MANAGER_SCRIPT_TEMPLATE = `// *** GOOGLE APPS SCRIPT - DS MANAGER v2 ***
// File ID: 1tyH_m_be2jUKkLjLF2saUzubRbXKwoJy19aabxXsXpw

// SHEET STRUCTURE:
// Sheet "Members": 
// 0:Rank | 1:Name | 2:Alliance | 3:THP | 4:Server | 5:Sq1 | 6:Sq2 | 7:Sq3 | 8:Tag | 9:R1 | 10:R2 | 11:DS Date | 12:Part. Count | 13:CS Tag | 14:CS R1 | 15:CS R2 | 16:CS Date

function doGet(e) {
  return handleRequest(e);
}

function doPost(e) {
  return handleRequest(e);
}

function handleRequest(e) {
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);
  
  try {
    const ss = SpreadsheetApp.openById("1tyH_m_be2jUKkLjLF2saUzubRbXKwoJy19aabxXsXpw");
    
    let action = e.parameter.action;
    let params = {};
    if (e.postData && e.postData.contents) {
      params = JSON.parse(e.postData.contents);
      if (!action) action = params.action;
    }

    const memberSheet = ss.getSheetByName("Members");
    if (!memberSheet) return response({error: "Members sheet missing"});

    // 1. GET MEMBERS
    if (action === 'get_members') {
      const data = memberSheet.getDataRange().getValues();
      const members = [];
      for(let i=1; i<data.length; i++) {
        if (params.server && String(data[i][4]) !== String(params.server)) continue;
        if (params.alliance && String(data[i][2]) !== String(params.alliance)) continue;
        
        members.push({
          rank: data[i][0],
          name: data[i][1],
          alliance: data[i][2],
          thp: data[i][3],
          server: data[i][4],
          sq1: data[i][5],
          sq2: data[i][6],
          sq3: data[i][7],
          tag: data[i][8] || null,
          r1: data[i][9] || null,
          r2: data[i][10] || null,
          dsDate: formatDate(data[i][11]),
          participationCount: Number(data[i][12]) || 0,
          csTag: data[i][13] || null,
          csR1: data[i][14] || null,
          csR2: data[i][15] || null,
          csDate: formatDate(data[i][16])
        });
      }
      return response(members);
    }

    // 2. SAVE PLAN
    if (action === 'save_plan') {
      const data = memberSheet.getDataRange().getValues();
      const updates = params.updates;
      const planType = params.planType || 'ds';
      if (!updates || updates.length === 0) return response({status: "No updates provided"});
      const updateMap = new Map();
      updates.forEach(u => updateMap.set(u.name, u));
      for(let i=1; i<data.length; i++) {
        const rowName = data[i][1];
        if (params.server && String(data[i][4]) !== String(params.server)) continue;
        if (updateMap.has(rowName)) {
           const update = updateMap.get(rowName);
           if (planType === 'cs') {
             memberSheet.getRange(i+1, 14).setValue(update.tag || "");
             memberSheet.getRange(i+1, 15).setValue(update.r1 || "");
             memberSheet.getRange(i+1, 16).setValue(update.r2 || "");
             memberSheet.getRange(i+1, 17).setValue(update.date || "");
           } else {
             memberSheet.getRange(i+1, 9).setValue(update.tag || "");
             memberSheet.getRange(i+1, 10).setValue(update.r1 || "");
             memberSheet.getRange(i+1, 11).setValue(update.r2 || "");
             memberSheet.getRange(i+1, 12).setValue(update.date || "");
           }
        }
      }
      return response({status: "Plan Saved"});
    }

    // 3. ADD MEMBER
    if (action === 'add_member') {
      memberSheet.appendRow([
        params.rank || "0",
        params.name,
        params.alliance,
        params.thp || 0,
        params.server,
        params.sq1 || "",
        params.sq2 || "",
        params.sq3 || "",
        "", "", "", "", 0, "", "", "", ""
      ]);
      return response({status: "Member Added"});
    }

    // 3.5 BULK ADD MEMBERS
    if (action === 'bulk_add_members') {
      const members = params.members;
      if (!members || !Array.isArray(members)) return response({error: "Invalid members data"});
      
      const rows = members.map(m => [
        m.rank || "0",
        m.name,
        m.alliance,
        m.thp || 0,
        m.server,
        m.sq1 || "",
        m.sq2 || "",
        m.sq3 || "",
        "", "", "", "", 0, "", "", "", ""
      ]);
      
      if (rows.length > 0) {
        memberSheet.getRange(memberSheet.getLastRow() + 1, 1, rows.length, 17).setValues(rows);
      }
      return response({status: "Bulk Import Successful"});
    }

    // 4. EDIT MEMBER
    if (action === 'edit_member') {
      const data = memberSheet.getDataRange().getValues();
      for(let i=1; i<data.length; i++) {
        if (String(data[i][1]) === String(params.oldName)) {
          memberSheet.getRange(i+1, 1).setValue(params.rank);
          memberSheet.getRange(i+1, 2).setValue(params.name);
          memberSheet.getRange(i+1, 3).setValue(params.alliance);
          memberSheet.getRange(i+1, 4).setValue(params.thp);
          memberSheet.getRange(i+1, 5).setValue(params.server);
          memberSheet.getRange(i+1, 6).setValue(params.sq1);
          memberSheet.getRange(i+1, 7).setValue(params.sq2);
          memberSheet.getRange(i+1, 8).setValue(params.sq3);
          return response({status: "Member Updated"});
        }
      }
      return response({error: "Member not found"});
    }

    // 5. DELETE MEMBER
    if (action === 'delete_member') {
      const data = memberSheet.getDataRange().getValues();
      for(let i=1; i<data.length; i++) {
        if (String(data[i][1]) === String(params.name)) {
          memberSheet.deleteRow(i+1);
          return response({status: "Member Deleted"});
        }
      }
      return response({error: "Member not found"});
    }

    // 6. PROCESS RESULTS
    if (action === 'process_results') {
      const historySheet = ss.getSheetByName("History");
      const date = params.date;
      const server = params.server;
      const alliance = params.alliance;
      const absentees = params.absentees || [];
      const participants = params.participants || [];
      if (absentees.length > 0) {
        const historyRows = absentees.map(name => [date, server, alliance, name]);
        historySheet.getRange(historySheet.getLastRow() + 1, 1, historyRows.length, 4).setValues(historyRows);
      }
      if (participants.length > 0) {
         const memberData = memberSheet.getDataRange().getValues();
         const participantSet = new Set(participants);
         for(let i=1; i<memberData.length; i++) {
            if (String(memberData[i][4]) === String(server) && participantSet.has(memberData[i][1])) {
               let currentCount = Number(memberData[i][12]) || 0;
               memberSheet.getRange(i+1, 13).setValue(currentCount + 1);
            }
         }
      }
      return response({status: "Results Processed"});
    }

    // 6.5 GET HISTORY
    if (action === 'get_history') {
      const historySheet = ss.getSheetByName("History");
      if (!historySheet) return response([]);
      const data = historySheet.getDataRange().getValues();
      const history = [];
      for(let i=1; i<data.length; i++) {
        if (params.server && String(data[i][1]) !== String(params.server)) continue;
        if (params.alliance && String(data[i][2]) !== String(params.alliance)) continue;
        history.push({
          date: data[i][0],
          server: data[i][1],
          alliance: data[i][2],
          name: data[i][3]
        });
      }
      return response(history);
    }

    // 7. BULK SYNC (Replace Alliance Data on Server, Preserve Metadata for Matches)
    if (action === 'bulk_sync_members') {
      const members = params.members;
      if (!members || !Array.isArray(members)) return response({error: "Invalid members data"});
      if (members.length === 0) return response({status: "No data to sync"});

      const targetServer = String(members[0].server).trim();
      const targetAlliance = String(members[0].alliance).trim();
      
      const sheet = memberSheet;
      const data = sheet.getDataRange().getValues();
      const headers = data[0];
      while (headers.length < 17) headers.push("");
      
      // 1. Separate rows: Target (Server+Alliance) vs Others
      const metadataMap = new Map();
      const otherRows = []; 
      
      for(let i=1; i<data.length; i++) {
        const row = data[i];
        const rowServer = String(row[4]).trim();
        const rowAlliance = String(row[2]).trim();
        
        if (rowServer === targetServer && rowAlliance === targetAlliance) {
           // Capture metadata from existing row in target group
           const name = String(row[1]).trim().toLowerCase();
           metadataMap.set(name, {
             sq1: row[5], sq2: row[6], sq3: row[7],
             tag: row[8], r1: row[9], r2: row[10],
             dsDate: row[11], partCount: row[12],
             csTag: row[13], csR1: row[14], csR2: row[15], csDate: row[16]
           });
        } else {
           while (row.length < headers.length) row.push("");
           otherRows.push(row);
        }
      }
      
      // 2. Build new rows for target group merging with preserved metadata
      const newGroupRows = members.map(m => {
        const name = String(m.name).trim();
        const key = name.toLowerCase();
        const meta = metadataMap.get(key) || {};
        
        const newRow = [
          m.rank || "0",
          name,
          targetAlliance, // Ensure alliance matches target
          m.thp || 0,
          targetServer,   // Ensure server matches target
          meta.sq1 || "",
          meta.sq2 || "",
          meta.sq3 || "",
          meta.tag || "",
          meta.r1 || "",
          meta.r2 || "",
          meta.dsDate || "",
          meta.partCount || 0,
          meta.csTag || "",
          meta.csR1 || "",
          meta.csR2 || "",
          meta.csDate || ""
        ];
        while (newRow.length < headers.length) newRow.push("");
        return newRow;
      });
      
      // 3. Write atomic update (Headers + Others + New Group)
      const finalData = [headers, ...otherRows, ...newGroupRows];
      sheet.clearContents();
      sheet.getRange(1, 1, finalData.length, finalData[0].length).setValues(finalData);
      
      return response({status: "Sync Complete: " + newGroupRows.length + " members updated for " + targetAlliance});
    }

    // 8. DELETE ALLIANCE
    if (action === 'delete_alliance') {
       const server = params.server;
       const alliance = params.alliance;
       const data = memberSheet.getDataRange().getValues();
       const rowsKeep = [];
       const headers = data[0];
       while (headers.length < 17) headers.push("");
       rowsKeep.push(headers);
       
       let deleted = 0;
       for(let i=1; i<data.length; i++) {
         const row = data[i];
         while (row.length < headers.length) row.push("");
         if (String(row[4]) == String(server) && String(row[2]) == String(alliance)) {
           deleted++;
           continue; 
         }
         rowsKeep.push(row);
       }
       
       if (deleted > 0) {
         memberSheet.clearContents();
         memberSheet.getRange(1, 1, rowsKeep.length, rowsKeep[0].length).setValues(rowsKeep);
       }
       return response({status: "Alliance Cleared"});
    }

    return response({error: "Invalid Action"});
  } catch(e) {
    return response({error: e.toString()});
  } finally {
    lock.releaseLock();
  }
}

function response(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function formatDate(dateObj) {
  if (!dateObj) return "";
  if (typeof dateObj !== 'object') return String(dateObj); 
  try {
    return Utilities.formatDate(dateObj, "GMT", "yyyy-MM-dd");
  } catch(e) { return String(dateObj); }
}
`;

const DATA_SCRIPT_TEMPLATE = `// *** GOOGLE APPS SCRIPT - DATA HUB ***
// Target Sheet ID: 1aEnCL874q0Lpw8-B22noCLCtmuRLCEIK_4UdVphMtw4

function getDatabaseSheet() {
  const ss = SpreadsheetApp.openById("1aEnCL874q0Lpw8-B22noCLCtmuRLCEIK_4UdVphMtw4");
  let sheet = ss.getSheetByName("Database");
  if (!sheet) {
    sheet = ss.insertSheet("Database");
    sheet.appendRow(["Rank", "Name", "Alliance", "Power", "Server", "Date"]);
  }
  return sheet;
}

function doGet(e) {
  const sheet = getDatabaseSheet();
  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
  
  const headers = data[0];
  const rows = data.slice(1);
  const result = rows.map(r => {
    let obj = {};
    headers.forEach((h, i) => obj[h] = r[i]);
    return obj;
  });
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);
  
  try {
    const params = JSON.parse(e.postData.contents);
    const sheet = getDatabaseSheet();
    const action = params.action;

    if (action === 'add') {
      sheet.appendRow([params.rank, params.name, params.alliance, params.power, params.server, new Date()]);
      return ContentService.createTextOutput(JSON.stringify({result: "Success"}));
    }
    
    if (action === 'edit') {
      const data = sheet.getDataRange().getValues();
      for(let i=1; i<data.length; i++) {
        if(data[i][1] == params.originalName && data[i][4] == params.originalServer) {
           sheet.getRange(i+1, 2).setValue(params.name);
           sheet.getRange(i+1, 3).setValue(params.alliance);
           sheet.getRange(i+1, 4).setValue(params.power);
           sheet.getRange(i+1, 5).setValue(params.server);
           sheet.getRange(i+1, 6).setValue(new Date());
           return ContentService.createTextOutput(JSON.stringify({result: "Updated"}));
        }
      }
    }
    
    if (action === 'delete') {
       const data = sheet.getDataRange().getValues();
       for(let i=1; i<data.length; i++) {
         if(data[i][1] == params.name && data[i][4] == params.server) {
           sheet.deleteRow(i+1);
           return ContentService.createTextOutput(JSON.stringify({result: "Deleted"}));
         }
       }
    }
    
    if (action === 'delete_server') {
       const data = sheet.getDataRange().getValues();
       for(let i=data.length-1; i>=1; i--) {
         if(String(data[i][4]) == String(params.server)) {
           sheet.deleteRow(i+1);
         }
       }
       return ContentService.createTextOutput(JSON.stringify({result: "Server Deleted"}));
    }
    
    return ContentService.createTextOutput(JSON.stringify({result: "Action not found"}));
    
  } catch(e) {
    return ContentService.createTextOutput(JSON.stringify({result: "Error: " + e.toString()}));
  } finally {
    lock.releaseLock();
  }
}`;

const USER_SCRIPT_TEMPLATE = `// *** GOOGLE APPS SCRIPT - USER DB ***
// Target File ID: 1eKjS7cK-W6z-1yAjygc0cdNJviz3mqPDNQhGe0yfV9Y
// Sheet Name: Users
// Columns: Name | Password | Role | Created | Login Count | Last Login Date | Server | Alliance
// IMPORTANT: After pasting this code, you MUST Deploy > Manage Deployments > Edit > Version: New > Deploy

function doGet(e) {
  const ss = SpreadsheetApp.openById("1eKjS7cK-W6z-1yAjygc0cdNJviz3mqPDNQhGe0yfV9Y");
  let sheet = ss.getSheetByName("Users");
  if (!sheet) sheet = ss.getSheets()[0]; // Fallback to first sheet
  
  if (!sheet) return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
  
  const data = sheet.getDataRange().getValues();
  const result = data.slice(1).map(r => ({
    name: r[0],
    pass: r[1],
    role: r[2],
    created: r[3],
    loginCount: r[4],
    lastLogin: r[5],
    allowedServer: r[6] || "",
    allowedAlliance: r[7] || ""
  }));
  
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  
  try {
    const params = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.openById("1eKjS7cK-W6z-1yAjygc0cdNJviz3mqPDNQhGe0yfV9Y");
    let sheet = ss.getSheetByName("Users");
    if (!sheet) sheet = ss.getSheets()[0];
    
    if(!sheet) {
       sheet = ss.insertSheet("Users");
       sheet.appendRow(["Name", "Password", "Role", "Created", "Login Count", "Last Login Date", "Server", "Alliance"]);
    }
    
    if (params.action === 'add_user') {
      sheet.appendRow([params.name, params.pass, params.role, new Date(), 0, "", params.allowedServer || "", params.allowedAlliance || ""]);
      return response("User Added");
    }
    
    if (params.action === 'delete_user') {
      const data = sheet.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][0]) == String(params.name)) {
          sheet.deleteRow(i + 1);
          return response("User Deleted");
        }
      }
      return response("User not found");
    }

    if (params.action === 'change_password') {
       const data = sheet.getDataRange().getValues();
       for(let i=1; i<data.length; i++) {
         if(String(data[i][0]) == String(params.name) && String(data[i][1]) == String(params.oldPass)) {
           sheet.getRange(i+1, 2).setValue(params.newPass);
           return response("Password Changed");
         }
       }
       return response("Error: Invalid Credentials");
    }

    if (params.action === 'change_name') {
       const data = sheet.getDataRange().getValues();
       for(let i=1; i<data.length; i++) {
         if(String(data[i][0]) == String(params.oldName)) {
           sheet.getRange(i+1, 1).setValue(params.newName);
           return response("Name Changed");
         }
       }
       return response("Name Not Found");
    }

    if (params.action === 'update_user_permissions') {
       const data = sheet.getDataRange().getValues();
       for(let i=1; i<data.length; i++) {
         if(String(data[i][0]) == String(params.name)) {
           sheet.getRange(i+1, 3).setValue(params.role);
           sheet.getRange(i+1, 7).setValue(params.allowedServer || "");
           sheet.getRange(i+1, 8).setValue(params.allowedAlliance || "");
           return response("Permissions Updated");
         }
       }
       return response("User Not Found: " + params.name);
    }

    if (params.action === 'login_stats') {
        const data = sheet.getDataRange().getValues();
        for(let i=1; i<data.length; i++) {
            if(String(data[i][0]) == String(params.name)) {
                let count = parseInt(data[i][4]) || 0;
                sheet.getRange(i+1, 5).setValue(count + 1);
                sheet.getRange(i+1, 6).setValue(new Date());
                return response("Stats Updated");
            }
        }
    }

    return response("Unknown Action: " + params.action);
  } catch(e) {
    return response("Error: " + e.toString());
  } finally {
    lock.releaseLock();
  }
}

function response(msg) {
  return ContentService.createTextOutput(JSON.stringify({result: msg})).setMimeType(ContentService.MimeType.JSON);
}`;

const LOGS_SCRIPT_TEMPLATE = `// *** GOOGLE APPS SCRIPT - LOGS & MESSAGES ***
// Target File: Bound to the Spreadsheet

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if(!ss.getSheetByName("SystemLogs")) ss.insertSheet("SystemLogs").appendRow(["Admin Name", "Action", "Date and Time"]);
  if(!ss.getSheetByName("Messages")) ss.insertSheet("Messages").appendRow(["Name", "Alliance", "Server", "Subject", "Message", "Date and Time"]);
}

function doGet(e) {
  return handleRequest(e);
}

function doPost(e) {
  return handleRequest(e);
}

function handleRequest(e) {
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);
  
  try {
    const ss = SpreadsheetApp.openById("1aEnCL874q0Lpw8-B22noCLCtmuRLCEIK_4UdVphMtw4");
    
    let action = e.parameter.action;
    let params = {};
    if (e.postData && e.postData.contents) {
      params = JSON.parse(e.postData.contents);
      if (!action) action = params.action;
    }

    if (action === 'get_logs') {
      const sheet = ss.getSheetByName("SystemLogs");
      if(!sheet) return response([]);
      const data = sheet.getDataRange().getValues();
      let logs = data.slice(1).map(r => ({
        user: r[0], message: r[1], timestamp: r[2]
      }));
      
      const startDate = e.parameter.startDate;
      const endDate = e.parameter.endDate;

      if (startDate) {
        const start = new Date(startDate);
        logs = logs.filter(l => new Date(l.timestamp) >= start);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        logs = logs.filter(l => new Date(l.timestamp) <= end);
      }

      if (!startDate && !endDate) {
        logs = logs.reverse().slice(0, 100);
      } else {
        logs = logs.reverse();
      }

      return response(logs);
    }
    
    if (action === 'add_log') {
      const sheet = ss.getSheetByName("SystemLogs");
      sheet.appendRow([params.user, params.message, new Date()]);
      return response({status: "Log Added"});
    }

    if (action === 'get_messages') {
      const sheet = ss.getSheetByName("Messages");
      if(!sheet) return response([]);
      const data = sheet.getDataRange().getValues();
      const msgs = data.slice(1).reverse().slice(0, 50).map(r => ({
        from: r[0], alliance: r[1], server: r[2], subject: r[3], message: r[4], timestamp: r[5]
      }));
      return response(msgs);
    }
    
    if (action === 'add_message') {
      const sheet = ss.getSheetByName("Messages");
      sheet.appendRow([params.name, params.alliance, params.server, params.subject, params.message, new Date()]);
      return response({status: "Message Sent"});
    }

    if (action === 'delete_message') {
      const sheet = ss.getSheetByName("Messages");
      const data = sheet.getDataRange().getValues();
      for (let i = data.length - 1; i >= 1; i--) {
        const row = data[i];
        if (row[0] == params.from && new Date(row[5]).getTime() == new Date(params.timestamp).getTime()) {
           sheet.deleteRow(i + 1);
           return response({status: "Message Deleted"});
        }
      }
      return response({status: "Message Not Found"});
    }

    if (action === 'delete_all_messages') {
      const sheet = ss.getSheetByName("Messages");
      const lastRow = sheet.getLastRow();
      if (lastRow > 1) {
        sheet.deleteRows(2, lastRow - 1);
      }
      return response({status: "All Messages Cleared"});
    }

    if (action === 'delete_all_logs') {
      const sheet = ss.getSheetByName("SystemLogs");
      const lastRow = sheet.getLastRow();
      if (lastRow > 1) {
        sheet.deleteRows(2, lastRow - 1);
      }
      return response({status: "All Logs Cleared"});
    }
    
    return response({error: "Invalid Action"});
    
  } catch(err) {
    return response({error: "Script Error: " + err.toString()});
  } finally {
    lock.releaseLock();
  }
}

function response(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}`;

const exportToCSV = (data: PlayerData[], filename: string) => {
    const csvContent = "No,Name,Alliance,Power,Server\n" + 
        data.map((p, i) => `${i+1},${p.name},${p.alliance},"${p.power}",${p.server}`).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
};

const ControlPanelTool: React.FC<ToolProps> = ({ navigateTo }) => {
  const { currentUser, allUsers, addUser, deleteUser, syncUsers, updateLocalUser, fetchUsers } = useAuth();
  
  // RBAC
  const allowedRoles = ['Admin', 'Supervisor', 'Leader'];
  const userRole = currentUser?.role;
  const isAuthorized = userRole && allowedRoles.includes(userRole);
  
  // --- SUB-COMPONENTS ---
  const DsMemberForm = useMemo(() => {
    return ({ editingMember, newMember, setEditingMember, setNewMember, onSave, userRole }: any) => (
        <form onSubmit={onSave} className="space-y-0.5 gap-0.5 pt-0">
            <div className="flex gap-1">
                <div className="w-[33.33%]">
                    <label className="text-[9px] font-black text-slate-500 uppercase block mb-0.5">No.</label>
                    <input 
                        type="number"
                        value={editingMember ? editingMember.rank : newMember.rank}
                        onChange={e => editingMember ? setEditingMember({...editingMember, rank: e.target.value}) : setNewMember({...newMember, rank: e.target.value})}
                        className="w-full bg-[#050911] border border-slate-700 rounded p-1 text-[10px] font-bold text-white outline-none focus:border-blue-500"
                    />
                </div>
                <div className="w-[66.66%]">
                    <label className="text-[9px] font-black text-slate-500 uppercase block mb-0.5">Name</label>
                    <input 
                        value={editingMember ? editingMember.name : newMember.name}
                        onChange={e => editingMember ? setEditingMember({...editingMember, name: e.target.value}) : setNewMember({...newMember, name: e.target.value})}
                        className="w-full bg-[#050911] border border-slate-700 rounded p-1 text-[10px] font-bold text-white outline-none focus:border-blue-500"
                        required
                    />
                </div>
            </div>
            <div className="grid grid-cols-3 gap-1">
                <div>
                    <label className="text-[9px] font-black text-slate-500 uppercase block mb-0.5">Server</label>
                    <input 
                        value={editingMember ? editingMember.server : newMember.server}
                        onChange={e => editingMember ? setEditingMember({...editingMember, server: e.target.value}) : setNewMember({...newMember, server: e.target.value})}
                        className="w-full bg-[#050911] border border-slate-700 rounded p-1 text-[10px] font-bold text-white outline-none focus:border-blue-500 disabled:opacity-50"
                        required
                        disabled={userRole === 'Leader'}
                    />
                </div>
                <div>
                    <label className="text-[9px] font-black text-slate-500 uppercase block mb-0.5">Alliance</label>
                    <input 
                        value={editingMember ? editingMember.alliance : newMember.alliance}
                        onChange={e => editingMember ? setEditingMember({...editingMember, alliance: e.target.value}) : setNewMember({...newMember, alliance: e.target.value})}
                        className="w-full bg-[#050911] border border-slate-700 rounded p-1 text-[10px] font-bold text-white outline-none focus:border-blue-500 disabled:opacity-50"
                        required
                        disabled={userRole === 'Leader'}
                    />
                </div>
                <div>
                    <label className="text-[9px] font-black text-slate-500 uppercase block mb-0.5">THP</label>
                    <input 
                        type="number"
                        value={editingMember ? editingMember.thp : newMember.thp}
                        onChange={e => editingMember ? setEditingMember({...editingMember, thp: e.target.value}) : setNewMember({...newMember, thp: e.target.value})}
                        className="w-full bg-[#050911] border border-slate-700 rounded p-1 text-[10px] font-bold text-white outline-none focus:border-blue-500"
                    />
                </div>
            </div>
            <div className="grid grid-cols-3 gap-1">
                <div>
                    <label className="text-[9px] font-black text-slate-500 uppercase block mb-0.5">Sq1</label>
                    <input 
                        type="number"
                        value={editingMember ? editingMember.sq1 : newMember.sq1}
                        onChange={e => editingMember ? setEditingMember({...editingMember, sq1: e.target.value}) : setNewMember({...newMember, sq1: e.target.value})}
                        className="w-full bg-[#050911] border border-slate-700 rounded p-1 text-[10px] font-bold text-white outline-none focus:border-blue-500"
                    />
                </div>
                <div>
                    <label className="text-[9px] font-black text-slate-500 uppercase block mb-0.5">Sq2</label>
                    <input 
                        type="number"
                        value={editingMember ? editingMember.sq2 : newMember.sq2}
                        onChange={e => editingMember ? setEditingMember({...editingMember, sq2: e.target.value}) : setNewMember({...newMember, sq2: e.target.value})}
                        className="w-full bg-[#050911] border border-slate-700 rounded p-1 text-[10px] font-bold text-white outline-none focus:border-blue-500"
                    />
                </div>
                <div>
                    <label className="text-[9px] font-black text-slate-500 uppercase block mb-0.5">Sq3</label>
                    <input 
                        type="number"
                        value={editingMember ? editingMember.sq3 : newMember.sq3}
                        onChange={e => editingMember ? setEditingMember({...editingMember, sq3: e.target.value}) : setNewMember({...newMember, sq3: e.target.value})}
                        className="w-full bg-[#050911] border border-slate-700 rounded p-1 text-[10px] font-bold text-white outline-none focus:border-blue-500"
                    />
                </div>
            </div>
            <div className="flex gap-2 pt-1">
                {editingMember && (
                    <button 
                        type="button"
                        onClick={() => setEditingMember(null)}
                        className="flex-1 py-1 bg-slate-800 hover:bg-slate-700 text-white rounded text-[10px] font-black uppercase tracking-widest transition-all"
                    >
                        Cancel
                    </button>
                )}
                <button 
                    type="submit"
                    className="flex-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 w-full"
                >
                    {editingMember ? 'Update Member' : 'ADD'}
                </button>
            </div>
        </form>
    );
  }, []);

  // --- STATE MANAGEMENT ---
  const [activeTab, setActiveTab] = useState<'logs' | 'users' | 'data' | 'ds-ops' | 'config' | 'profile'>('profile');

  const [players, setPlayers] = useState<PlayerData[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [logStartDate, setLogStartDate] = useState<Date | null>(null);
  const [logEndDate, setLogEndDate] = useState<Date | null>(null);
  const [logSearchTerm, setLogSearchTerm] = useState('');
  const [messages, setMessages] = useState<AdminMessage[]>([]);
  const [messageSearchTerm, setMessageSearchTerm] = useState('');
  const [lastBackupTime, setLastBackupTime] = useState<string | null>(null);

  const [powerGrowth, setPowerGrowth] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      return saved ? JSON.parse(saved).powerGrowth ?? 1 : 1;
    } catch (e) {
      return 1;
    }
  });

  // URLs
  const [cloudUrl, setCloudUrl] = useState<string>(() => localStorage.getItem(CLOUD_URL_KEY) || DEFAULT_CLOUD_URL);
  const [userDbUrl, setUserDbUrl] = useState<string>(() => localStorage.getItem(USER_DB_URL_KEY) || DEFAULT_USER_DB_URL);
  const [logsDbUrl, setLogsDbUrl] = useState<string>(() => localStorage.getItem(LOGS_DB_URL_KEY) || DEFAULT_LOGS_URL);
  const [dsManagerUrl, setDsManagerUrl] = useState<string>(() => localStorage.getItem(DS_MANAGER_URL_KEY) || DEFAULT_DS_MANAGER_URL);

  const [cloudStatus, setCloudStatus] = useState<'disconnected' | 'idle' | 'verified' | 'syncing' | 'error'>('idle');
  const [logSyncStatus, setLogSyncStatus] = useState<'idle' | 'syncing' | 'success'>('idle');
  const [userSyncStatus, setUserSyncStatus] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');
  const [isProcessing, setIsProcessing] = useState(false); 
  const [processLogs, setProcessLogs] = useState<string[]>([]);

  // Admin Data State
  const [newEntry, setNewEntry] = useState({ name: '', alliance: '', power: '', server: '' });
  const [rapidSearch, setRapidSearch] = useState('');
  const [rapidSearchInput, setRapidSearchInput] = useState('');

  useEffect(() => {
      const timer = setTimeout(() => {
          setRapidSearch(rapidSearchInput);
      }, 300);
      return () => clearTimeout(timer);
  }, [rapidSearchInput]);
  
  // Rapid Editor Advanced
  const [rapidShowAdvanced, setRapidShowAdvanced] = useState(false);
  const [rapidMinPower, setRapidMinPower] = useState('');
  const [rapidMaxPower, setRapidMaxPower] = useState('');
  const [rapidServerFilter, setRapidServerFilter] = useState('');
  const [rapidSelectedIds, setRapidSelectedIds] = useState<string[]>([]);
  const [bulkAllianceInput, setBulkAllianceInput] = useState('');
  const [bulkServerInput, setBulkServerInput] = useState('');

  // User Management State
  const [newUser, setNewUser] = useState({ name: '', pass: '', role: 'Normal User' as UserRole, allowedServer: '', allowedAlliance: '' });
  const [editingUser, setEditingUser] = useState<{ name: string, role: UserRole, allowedServer: string, allowedAlliance: string } | null>(null);
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [userSearchInput, setUserSearchInput] = useState('');

  useEffect(() => {
      const timer = setTimeout(() => {
          setUserSearchTerm(userSearchInput);
      }, 300);
      return () => clearTimeout(timer);
  }, [userSearchInput]);

  const [userDateFilter, setUserDateFilter] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [bulkRole, setBulkRole] = useState<UserRole>('Normal User');

  // DS OPS State
  const [dsOpsMembers, setDsOpsMembers] = useState<any[]>([]);
  const [dsOpsSearch, setDsOpsSearch] = useState('');
  const [dsOpsSearchInput, setDsOpsSearchInput] = useState('');

  useEffect(() => {
      const timer = setTimeout(() => {
          setDsOpsSearch(dsOpsSearchInput);
      }, 300);
      return () => clearTimeout(timer);
  }, [dsOpsSearchInput]);

  const [dsOpsSelectedServer, setDsOpsSelectedServer] = useState('');
  const [dsOpsSelectedAlliance, setDsOpsSelectedAlliance] = useState('');
  const [dsOpsEditingMember, setDsOpsEditingMember] = useState<any | null>(null);
  const [dsOpsNewMember, setDsOpsNewMember] = useState({
      rank: '', name: '', alliance: '', thp: '', server: '', sq1: '', sq2: '', sq3: ''
  });

  // Config
  const [growthInput, setGrowthInput] = useState(powerGrowth.toString());
  const [selectedServerForOps, setSelectedServerForOps] = useState('');
  const [dateOverrideInput, setDateOverrideInput] = useState(new Date().toISOString().split('T')[0]);
  const [deletedServerBackup, setDeletedServerBackup] = useState<{name: string, data: PlayerData[]} | null>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);
  
  // Editing State
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState<Partial<PlayerData>>({});

  const [showScriptModal, setShowScriptModal] = useState<{ open: boolean, type: 'data' | 'user' | 'logs' | 'ds' }>({ open: false, type: 'data' });

  // Profile Management State
  const [passwordForm, setPasswordForm] = useState({ oldPass: '', newPass: '', confirmPass: '' });
  const [nameForm, setNameForm] = useState({ newName: '' });

  // Confirmation Modal
  const [confirmModal, setConfirmModal] = useState<{
      isOpen: boolean;
      title: string;
      message: string;
      onConfirm: () => void;
      type: 'warning' | 'info' | 'danger';
  } | null>(null);

  const [passwordInput, setPasswordInput] = useState('');

  const [notification, setNotification] = useState<{message: string, type: 'success' | 'error' | 'warning'} | null>(null);

  // --- ACCESS CHECK ---
  if (!currentUser || !isAuthorized) {
      return (
          <div className="flex flex-col items-center justify-center h-full w-full bg-[#020617] text-white">
              <div className="w-20 h-20 bg-red-900/20 border border-red-600 rounded-md flex items-center justify-center mb-6">
                  <i className="fa-solid fa-ban text-4xl text-red-500"></i>
              </div>
              <h2 className="text-3xl font-black uppercase tracking-tighter mb-2">Access Denied</h2>
              <p className="text-slate-500 font-bold uppercase tracking-widest">Authorized Personnel Only</p>
              <button onClick={() => navigateTo('landing')} className="mt-8 px-6 py-3 bg-slate-800 hover:bg-slate-700 text-white rounded-sm font-bold uppercase tracking-widest transition-colors">Return Home</button>
          </div>
      );
  }

  // --- HELPERS ---

  const formatBackupDate = (isoString?: string | null) => {
      if (!isoString || isoString === "Never") return "Never";
      const date = new Date(isoString);
      const day = date.getDate().toString().padStart(2, '0');
      const month = date.toLocaleString('default', { month: 'short' });
      const year = date.getFullYear();
      return `${day}-${month}-${year}`;
  };

  const getRoleColor = (role: string) => {
      switch(role) {
          case 'Admin': return 'text-amber-500';
          case 'Supervisor': return 'text-red-500';
          case 'Leader': return 'text-blue-500';
          default: return 'text-slate-500';
      }
  };

  const getRoleBadgeColor = (role: string) => {
      switch(role) {
          case 'Admin': return 'bg-amber-900/20 text-amber-500 border-amber-500/30';
          case 'Supervisor': return 'bg-red-900/20 text-red-500 border-red-500/30';
          case 'Leader': return 'bg-blue-900/20 text-blue-500 border-blue-500/30';
          default: return 'bg-slate-800 text-slate-500 border-slate-700';
      }
  };

  const addProcessLog = (msg: string) => {
      setProcessLogs(prev => [...prev, `[${new Date().toLocaleTimeString().split(' ')[0]}] ${msg}`]);
  };

  const addLogEntry = async (message: string) => {
      const newLog: LogEntry = {
          id: generateId(),
          message: `${message} by ${currentUser?.name || 'System'}.`,
          timestamp: new Date().toISOString(),
          source: 'local'
      };
      
      let currentLogs = [];
      try {
          currentLogs = JSON.parse(localStorage.getItem(LOGS_KEY) || '[]');
      } catch (e) {
          currentLogs = [];
      }
      const updatedLogs = [newLog, ...currentLogs].slice(0, 100);
      localStorage.setItem(LOGS_KEY, JSON.stringify(updatedLogs));
      setLogs(updatedLogs);

      if (logsDbUrl) {
          try {
              await fetch(logsDbUrl, {
                  method: 'POST',
                  redirect: 'follow',
                  credentials: 'omit',
                  headers: { 'Content-Type': 'text/plain' },
                  body: JSON.stringify({ action: 'add_log', user: currentUser?.name || 'System', message: message })
              });
          } catch(e) { console.warn("Failed to push log to cloud", e); }
      }
  };

  const getActiveUrl = () => {
      return cloudUrl && cloudUrl.trim() !== '' ? cloudUrl : DEFAULT_CLOUD_URL;
  };

  // --- CLOUD FETCHERS ---

  const fetchLogsFromCloud = async () => {
      if (!logsDbUrl) return;
      setLogSyncStatus('syncing');
      try {
          const formatDate = (d: Date) => new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
          let logsUrl = `${logsDbUrl}?action=get_logs`;
          if (logStartDate) logsUrl += `&startDate=${formatDate(logStartDate)}`;
          if (logEndDate) logsUrl += `&endDate=${formatDate(logEndDate)}`;

          const [logsRes, msgRes] = await Promise.all([
              fetch(logsUrl, { method: 'GET', redirect: 'follow', credentials: 'omit' }),
              fetch(`${logsDbUrl}?action=get_messages`, { method: 'GET', redirect: 'follow', credentials: 'omit' })
          ]);

          const data = await logsRes.json();
          if (Array.isArray(data)) {
              const formatted: LogEntry[] = data.map((l: any) => ({
                  id: generateId(),
                  timestamp: l.timestamp,
                  message: `${l.message} (User: ${l.user})`,
                  source: 'cloud'
              }));
              setLogs(formatted);
              localStorage.setItem(LOGS_KEY, JSON.stringify(formatted));
          }
          
          const msgData = await msgRes.json();
          if (Array.isArray(msgData)) {
              const formattedMsgs: AdminMessage[] = msgData.map((m: any) => ({
                  id: generateId(),
                  timestamp: m.timestamp,
                  from: m.from,
                  alliance: m.alliance,
                  server: m.server,
                  subject: m.subject,
                  message: m.message,
                  read: m.read || false,
                  source: 'cloud'
              }));
              setMessages(formattedMsgs);
              localStorage.setItem(MESSAGES_KEY, JSON.stringify(formattedMsgs));
          }
          setLogSyncStatus('success');
      } catch (e) { 
          console.error("Logs sync error", e);
          setLogSyncStatus('idle'); 
      }
  };

  const handleDeleteMessage = async (msg: AdminMessage) => {
      setConfirmModal({
          isOpen: true,
          title: "Delete Message",
          message: `Delete message from ${msg.from}?`,
          type: 'danger',
          onConfirm: async () => {
              setMessages(prev => prev.filter(m => m.id !== msg.id));
              setNotification({ message: "Message deleted.", type: 'success' });
              if (logsDbUrl && msg.source === 'cloud') {
                  try {
                      await fetch(logsDbUrl, {
                          method: 'POST',
                          redirect: 'follow',
                          credentials: 'omit',
                          headers: { 'Content-Type': 'text/plain' },
                          body: JSON.stringify({ action: 'delete_message', from: msg.from, timestamp: msg.timestamp })
                      });
                      addLogEntry(`deleted message from ${msg.from}`);
                  } catch(e) { console.warn("Delete msg failed", e); }
              }
          }
      });
  };

  const handleDeleteAllMessages = async () => {
      setConfirmModal({
          isOpen: true,
          title: "Delete All Messages",
          message: "Are you sure you want to clear ALL messages from the cloud database? This cannot be undone.",
          type: 'danger',
          onConfirm: async () => {
              setMessages([]);
              setNotification({ message: "All messages deleted.", type: 'success' });
              if (logsDbUrl) {
                  try {
                      const url = new URL(logsDbUrl);
                      url.searchParams.set('action', 'delete_all_messages');
                      await fetch(url.toString(), {
                          method: 'GET',
                          redirect: 'follow',
                          credentials: 'omit'
                      });
                      addLogEntry(`cleared all supervisor messages from cloud`);
                  } catch(e) { 
                      console.warn("Delete all msgs failed", e);
                      addLogEntry(`failed to clear cloud logs: ${e instanceof Error ? e.message : String(e)}`);
                   }
              }
          }
      });
  };

  const fetchFromCloud = async (isSilent: boolean = false): Promise<{ success: boolean, data: PlayerData[], error?: string }> => {
      const currentUrl = getActiveUrl();
      if (!currentUrl) return { success: false, data: [], error: "No URL configured" };
      
      setCloudStatus('syncing');
      
      try {
          const res = await fetch(`${currentUrl}?t=${Date.now()}`, { 
              method: 'GET', 
              redirect: 'follow',
              credentials: 'omit' 
          });
          
          if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
          
          const text = await res.text();
          let rawData;
          try {
              rawData = JSON.parse(text);
          } catch (e) {
              throw new Error("Invalid JSON response.");
          }

          if (Array.isArray(rawData)) {
              if(!isSilent) addProcessLog(`Retrieved ${rawData.length} records.`);
              
              const processedData: PlayerData[] = rawData.map((p: any) => ({
                  id: generateId(), 
                  rank: String(p.Rank || '0'),
                  name: String(p.Name || '').trim(),
                  alliance: String(p.Alliance || '').trim(),
                  power: typeof p.Power === 'number' ? p.Power : parseFloat(String(p.Power).replace(/,/g, '') || '0'),
                  originalPower: p.OriginalPower !== undefined ? parseFloat(p.OriginalPower) : (typeof p.Power === 'number' ? p.Power : parseFloat(String(p.Power).replace(/,/g, '') || '0')), 
                  server: String(p.Server || '').trim(),
                  lastUpdated: p.Date || new Date().toISOString()
              }));
              
              setCloudStatus('verified');
              return { success: true, data: processedData };
          } else {
              throw new Error("Invalid data format.");
          }
      } catch (e: any) {
          if (!isSilent) console.error(e);
          setCloudStatus('error');
          if (!isSilent) {
              addProcessLog(`ERROR: ${e.message}`);
              setNotification({ message: e.message, type: 'error' });
          }
          return { success: false, data: [], error: e.message };
      } finally {
          if (!isSilent) setTimeout(() => setIsProcessing(false), 1000);
      }
  };

  const sendToCloud = async (action: 'add' | 'edit' | 'delete' | 'delete_server' | 'backup' | 'restore' | 'overwrite_server' | 'get_backup_time', payload: any = {}, silent = false): Promise<boolean> => {
      const currentUrl = getActiveUrl();
      if (!currentUrl) return false;
      
      setCloudStatus('syncing');

      if (!silent) {
          setIsProcessing(true);
          setProcessLogs([]);
          addProcessLog(`Executing Action: ${action.toUpperCase()}...`);
      }
      
      const body = JSON.stringify({ action, ...payload });

      try {
          if(!silent) addProcessLog("Sending request...");
          const res = await fetch(currentUrl, {
              method: 'POST',
              redirect: 'follow',
              headers: { 'Content-Type': 'text/plain' },
              credentials: 'omit',
              body: body
          });
          
          if (!silent) {
              try {
                  const json = await res.json();
                  if (json.result && json.result.startsWith("Error")) {
                      throw new Error(json.result);
                  }
                  addProcessLog(json.result || "Operation successful.");
              } catch(e) {
                  addProcessLog("Operation successful (No JSON response).");
              }
          }
          
          setCloudStatus('verified');
          return true;
      } catch (e: any) {
          console.warn("Fallback POST...", e);
          setCloudStatus('error');
          if (!silent) {
              addProcessLog(`ERROR: ${e.message}`);
              setNotification({ message: `Action failed: ${e.message}`, type: 'error' });
          }
          return false;
      } finally {
          if (!silent) setTimeout(() => setIsProcessing(false), 1000);
      }
  };

  const fetchBackupTime = async () => {
        const currentUrl = getActiveUrl();
        if (!currentUrl) return;
        try {
            const res = await fetch(currentUrl, {
                method: 'POST',
                redirect: 'follow',
                headers: { 'Content-Type': 'text/plain' },
                credentials: 'omit',
                body: JSON.stringify({ action: 'get_backup_time' })
            });
            const json = await res.json();
            if (json.result && !json.result.startsWith("Error")) {
                setLastBackupTime(json.result);
            }
        } catch (e) {
            // Silently ignore backup time fetch errors
            // console.warn("Failed to fetch backup time", e);
        }
  };

  const executeSync = async () => {
      const result = await fetchFromCloud();
      if (result.success) {
          setPlayers(result.data);
      }
  };

  const executeBackup = async () => {
      const success = await sendToCloud('backup');
      if (success) {
          setNotification({ message: "Backup Created Successfully on Cloud.", type: 'success' });
          addLogEntry("performed system backup");
          fetchBackupTime(); 
      }
  };

  const handleBackup = () => {
      setConfirmModal({
          isOpen: true,
          title: "System Backup",
          message: "Overwrite LW-Backup with current content of LW-Database?\n\nThis process is irreversible. Ensure LW-Database is healthy before backing up.",
          onConfirm: executeBackup,
          type: 'warning'
      });
  };

  const executeRestore = async () => {
      const success = await sendToCloud('restore');
      if (success) {
          addLogEntry("restored database from backup");
          setTimeout(() => executeSync(), 1500); 
      }
  };

  const handleRestore = () => {
      setConfirmModal({
          isOpen: true,
          title: "Restore Data",
          message: "WARNING: Overwrite LW-Database with data from LW-Backup? This cannot be undone.",
          onConfirm: executeRestore,
          type: 'danger'
      });
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEntry.name || !newEntry.alliance || !newEntry.power || !newEntry.server) {
        setNotification({ message: "All fields are required", type: 'error' });
        return;
    }

    const pwr = parseInt(newEntry.power.replace(/,/g, '')) || 0;
    const playerToAdd = {
        rank: '0',
        name: newEntry.name,
        alliance: newEntry.alliance,
        power: pwr,
        server: String(newEntry.server).trim()
    };

    setPlayers(prev => [{
        id: generateId(),
        ...playerToAdd,
        originalPower: pwr,
        lastUpdated: new Date().toISOString()
    }, ...prev]);

    const success = await sendToCloud('add', playerToAdd);
    
    if (success) {
        addLogEntry(`added new operative ${newEntry.name}`);
        setNotification({ message: "Entry Added.", type: 'success' });
        setNewEntry({ name: '', alliance: '', power: '', server: '' });
        executeSync();
    } else {
        setNotification({ message: "Cloud sync failed. Entry exists locally only.", type: 'error' });
    }
  };

  const handleDelete = (id: string) => {
    const targetPlayer = players.find(p => p.id === id);
    if (!targetPlayer) return;

    setConfirmModal({
        isOpen: true,
        title: "Delete Record",
        message: `Delete ${targetPlayer.name} from Server ${targetPlayer.server}?`,
        type: 'danger',
        onConfirm: async () => {
            setPlayers(prev => prev.filter(p => p.id !== id));
            
            const success = await sendToCloud('delete', { 
                name: targetPlayer.name.trim(), 
                server: targetPlayer.server.trim() 
            });
            
            if (success) {
                addLogEntry(`deleted record for ${targetPlayer.name} (${targetPlayer.server})`);
                setNotification({ message: "Record Deleted.", type: 'success' });
                executeSync();
            } else {
                setNotification({ message: "Delete failed on Cloud.", type: 'error' });
                executeSync(); 
            }
        }
    });
  };

  const handleStartEdit = (player: PlayerData) => {
      setEditingRowId(player.id);
      setEditFormData(player);
  };

  const handleSaveEdit = async () => {
      const originalPlayer = players.find(p => p.id === editingRowId);
      if (!originalPlayer || !editingRowId) return;

      const updatedPlayer = { ...originalPlayer, ...editFormData };
      
      setPlayers(prev => prev.map(p => p.id === editingRowId ? updatedPlayer : p));
      setEditingRowId(null);

      const success = await sendToCloud('edit', {
          originalName: originalPlayer.name.trim(),
          originalServer: originalPlayer.server.trim(),
          ...updatedPlayer
      });

      if (success) {
          setNotification({ message: "Record Updated.", type: 'success' });
          addLogEntry(`updated record for ${updatedPlayer.name}`);
          executeSync();
      } else {
          setNotification({ message: "Cloud update failed.", type: 'error' });
      }
  };

  const handleRapidSelectAll = () => {
      const allIds = rapidFilteredPlayers.map(p => p.id);
      if (rapidSelectedIds.length === allIds.length && allIds.length > 0) {
          setRapidSelectedIds([]);
      } else {
          setRapidSelectedIds(allIds);
      }
  };

  const toggleRapidSelection = (id: string) => {
      setRapidSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleBulkUpdate = (field: 'alliance' | 'server') => {
      const value = field === 'alliance' ? bulkAllianceInput : bulkServerInput;
      if (!value.trim()) {
          setNotification({ message: "Please enter a value.", type: 'error' });
          return;
      }

      setConfirmModal({
          isOpen: true,
          title: "Bulk Update",
          message: `Update ${field.toUpperCase()} to '${value}' for ${rapidSelectedIds.length} records? This operation may take some time.`,
          type: 'warning',
          onConfirm: async () => {
              setIsProcessing(true);
              setProcessLogs([]);
              addProcessLog(`Starting bulk update for ${rapidSelectedIds.length} items...`);

              const targets = players.filter(p => rapidSelectedIds.includes(p.id));
              let successCount = 0;

              for (const p of targets) {
                  const payload = {
                      originalName: p.name.trim(),
                      originalServer: p.server.trim(),
                      ...p,
                      [field]: value
                  };
                  
                  const success = await sendToCloud('edit', payload, true);
                  if (success) {
                      successCount++;
                      addProcessLog(`Updated ${p.name}`);
                  } else {
                      addProcessLog(`FAILED to update ${p.name}`);
                  }
              }

              setIsProcessing(false);
              setRapidSelectedIds([]);
              setBulkAllianceInput('');
              setBulkServerInput('');
              setNotification({ message: `Bulk update complete. Success: ${successCount}/${targets.length}`, type: 'success' });
              addLogEntry(`bulk updated ${field} for ${successCount} records`);
              executeSync();
          }
      });
  };

  const executeDeleteServer = async (targetServer: string) => {
    const success = await sendToCloud('delete_server', { server: targetServer });
    
    if (success) {
        setNotification({ message: `Server ${targetServer} deleted from Cloud Database.`, type: 'success' });
        addLogEntry(`deleted all records for Server ${targetServer}`);
        setSelectedServerForOps('');
        executeSync();
    } else {
        setNotification({ message: "Failed to delete server on cloud.", type: 'error' });
    }
  };

  const handleDeleteServer = () => {
    if (!selectedServerForOps) return;
    const targetServer = String(selectedServerForOps).trim();

    setConfirmModal({
        isOpen: true,
        title: `Delete Server ${targetServer}`,
        message: `Delete ALL data for Server ${targetServer} from the Cloud Database? \n\nWARNING: This action is irreversible on the cloud side.`,
        onConfirm: () => executeDeleteServer(targetServer),
        type: 'danger'
    });
  };

  const executeUpdateServerDate = async (targetServer: string) => {
     const nowIso = new Date().toISOString();
     setPlayers(prev => prev.map(p => p.server === targetServer ? { ...p, lastUpdated: nowIso } : p));

     const success = await sendToCloud('overwrite_server', { server: targetServer });
     if (success) {
         setNotification({ message: `Updated Server ${targetServer} date on Cloud.`, type: 'success' });
         addLogEntry(`updated sync date for server ${targetServer}`);
         executeSync();
     } else {
         setNotification({ message: "Cloud update failed.", type: 'error' });
     }
  };

  const handleUpdateServerDate = () => {
     if (!selectedServerForOps) return;
     const targetServer = String(selectedServerForOps).trim();
     setConfirmModal({
         isOpen: true,
         title: "Update Sync Date",
         message: `Update sync date for ALL records in Server ${targetServer} to NOW?`,
         onConfirm: () => executeUpdateServerDate(targetServer),
         type: 'info'
     });
  };

  const handleUndoDeleteServer = () => {
      if (!deletedServerBackup) return;
      setPlayers(prev => [...prev, ...deletedServerBackup.data]);
      setDeletedServerBackup(null);
  };

  const handleApplyGrowth = () => {
      const val = parseFloat(growthInput);
      if (isNaN(val)) return;
      setPowerGrowth(val);
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ powerGrowth: val }));

      const now = new Date();
      let affectedCount = 0;

      const updatedPlayers = players.map(p => {
          const date = new Date(p.lastUpdated || now.toISOString());
          const diffTime = now.getTime() - date.getTime();
          const diffDays = diffTime / (1000 * 3600 * 24);

          if (diffDays >= 7) {
              const weeks = Math.floor(diffDays / 7);
              if (weeks > 0) {
                  const growthRate = val / 100;
                  const growthFactor = Math.pow(1 + growthRate, weeks);
                  affectedCount++;
                  const basePower = p.originalPower ?? p.power;
                  return { 
                      ...p, 
                      power: Math.floor(basePower * growthFactor),
                      originalPower: basePower 
                  };
              }
          }
          return p;
      });

      if (affectedCount > 0) {
          setPlayers(updatedPlayers);
          setNotification({ message: `Recalculated locally for ${affectedCount} records based on date.`, type: 'success' });
      } else {
          setNotification({ message: "No records old enough (>7 days) to grow.", type: 'success' });
      }
  };

  const handleSaveUrl = (key: string, val: string, setFn: (v: string) => void) => {
      localStorage.setItem(key, val);
      setFn(val);
      setNotification({ message: "URL saved.", type: 'success' });
      if (key === CLOUD_URL_KEY) {
          fetchFromCloud(true).then(res => {
              if (res.success) {
                  setCloudStatus('verified');
                  setNotification({ message: "Connection Verified!", type: 'success' });
              } else {
                  setCloudStatus('error');
                  setNotification({ message: "Saved, but connection failed.", type: 'error' });
              }
          });
      }
  };

  const handleExportData = (exportAll: boolean) => {
      if (exportAll) {
          if (players.length === 0) {
              setNotification({ message: "No data to export", type: 'error' });
              return;
          }
          exportToCSV(players, `LW_Database_Full_${new Date().toISOString().split('T')[0]}.csv`);
          addLogEntry("exported full database");
      } else {
          if (!selectedServerForOps) {
              setNotification({ message: "No server selected for export", type: 'error' });
              return;
          }
          const targetServer = String(selectedServerForOps).trim();
          const serverData = players.filter(p => String(p.server).trim() === targetServer);
          if (serverData.length === 0) {
               setNotification({ message: "No data found for selected server", type: 'error' });
               return;
          }
          exportToCSV(serverData, `LW_Database_Server_${targetServer}_${new Date().toISOString().split('T')[0]}.csv`);
          addLogEntry(`exported data for Server ${targetServer}`);
      }
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (evt) => {
          const text = evt.target?.result as string;
          if (!text) return;

          const lines = text.trim().split('\n');
          const newData: PlayerData[] = [];
          const separator = text.includes('\t') ? '\t' : ',';

          for (const line of lines) {
              if (!line.trim()) continue;
              const parts = line.split(separator).map(p => p.trim().replace(/^"|"$/g, ''));
              let rank = '0', name = 'Unknown', alliance = 'N/A', power = 0, server = 'Unknown';

              if (parts.length >= 4) {
                   rank = parts[0] || '0';
                   name = parts[1] || 'Unknown';
                   alliance = parts[2] || 'N/A';
                   const powerStr = parts[3]?.replace(/,/g, '') || '0';
                   power = parseInt(powerStr) || 0;
                   server = parts[4] || 'Unknown';
              }

              if (power > 0) {
                  newData.push({
                      id: generateId(),
                      rank,
                      name,
                      alliance,
                      power,
                      originalPower: power,
                      server,
                      lastUpdated: new Date().toISOString()
                  });
              }
          }

          if (newData.length > 0) {
              setPlayers(prev => [...newData, ...prev]);
              setNotification({ message: `Imported ${newData.length} records locally.`, type: 'success' });
              addLogEntry(`imported ${newData.length} records via CSV upload`);
          } else {
              setNotification({ message: "No valid data found in CSV.", type: 'error' });
          }
          
          if (csvInputRef.current) csvInputRef.current.value = '';
      };
      reader.readAsText(file);
  };

  const getStatusTitle = () => {
      switch(cloudStatus) {
          case 'verified': return 'Connection Verified';
          case 'syncing': return 'Syncing...';
          case 'error': return 'Connection Error';
          case 'idle': return 'Connecting...';
          default: return 'Disconnected';
      }
  }

  const handleRefreshUsers = async () => {
      setUserSyncStatus('syncing');
      try {
          await fetchUsers();
          setUserSyncStatus('success');
          setTimeout(() => setUserSyncStatus('idle'), 2000);
      } catch (e) {
          setUserSyncStatus('error');
      }
  };

  const [isDsFetching, setIsDsFetching] = useState(false);
  const [dsSyncStatus, setDsSyncStatus] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');
  const [dsOpsShowCsvModal, setDsOpsShowCsvModal] = useState(false);

  // --- DS OPS Handlers ---
  const fetchDsOpsData = async () => {
      if (!dsManagerUrl) {
          setNotification({ message: "DS Manager URL not configured", type: 'error' });
          return;
      }
      setIsDsFetching(true);
      setDsSyncStatus('syncing');
      try {
          const res = await fetch(`${dsManagerUrl}?action=get_members&t=${Date.now()}`, {
              method: 'GET',
              redirect: 'follow',
              credentials: 'omit'
          });
          
          if (!res.ok) throw new Error(`HTTP Error ${res.status}`);

          const text = await res.text();
          if (text.trim().startsWith('<')) {
             throw new Error("Invalid response (HTML). Check script deployment.");
          }

          let data;
          try {
              data = JSON.parse(text);
          } catch (e) {
              throw new Error("Invalid JSON response");
          }

          if (Array.isArray(data)) {
              setDsOpsMembers(data);
              setDsSyncStatus('success');
          } else {
              console.error("Invalid Data Format", data);
              setDsSyncStatus('error');
              setNotification({ message: "Invalid data format received", type: 'error' });
          }
      } catch (e: any) {
          console.error("DS OPS Fetch Error", e);
          setNotification({ message: `Fetch Failed: ${e.message}`, type: 'error' });
          setDsSyncStatus('error');
      } finally {
          setIsDsFetching(false);
      }
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !dsManagerUrl || !dsOpsSelectedServer || !dsOpsSelectedAlliance) {
          setNotification({ message: "Please select Server and Alliance first", type: 'error' });
          return;
      }

      const reader = new FileReader();
      reader.onload = async (event) => {
          const text = event.target?.result as string;
          const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
          
          // Skip header if it looks like one
          const startIdx = (lines[0].toLowerCase().includes('name') || lines[0].toLowerCase().includes('rank')) ? 1 : 0;
          const membersToImport = [];

          for (let i = startIdx; i < lines.length; i++) {
              const parts = lines[i].split(',').map(p => p.trim());
              if (parts.length >= 2) {
                  membersToImport.push({
                      rank: parts[0] || '',
                      name: parts[1] || '',
                      thp: parts[2] || '0',
                      sq1: parts[3] || '0',
                      sq2: parts[4] || '0',
                      sq3: parts[5] || '0',
                      server: dsOpsSelectedServer,
                      alliance: dsOpsSelectedAlliance
                  });
              }
          }

          if (membersToImport.length === 0) {
              setNotification({ message: "No valid members found in CSV", type: 'error' });
              return;
          }

          setIsProcessing(true);
          try {
              const res = await fetch(`${dsManagerUrl}?action=bulk_add_members`, {
                  method: 'POST',
                  redirect: 'follow',
                  headers: { 'Content-Type': 'text/plain' },
                  body: JSON.stringify({
                      action: 'bulk_add_members',
                      members: membersToImport
                  })
              });
              const json = await res.json();
              if (json.status) {
                  setNotification({ message: `Imported ${membersToImport.length} members successfully`, type: 'success' });
                  setDsOpsShowCsvModal(false);
                  fetchDsOpsData();
              } else {
                  if (json.error === "Invalid Action") {
                      throw new Error("Script outdated. Please update DS Manager script.");
                  }
                  throw new Error(json.error || "Import Failed");
              }
          } catch (err: any) {
              setNotification({ message: err.message, type: 'error' });
          } finally {
              setIsProcessing(false);
              if (csvInputRef.current) csvInputRef.current.value = '';
          }
      };
      reader.readAsText(file);
  };

  const handleSaveDsMember = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!dsManagerUrl) return;
      
      const isEditing = !!dsOpsEditingMember;
      const member = isEditing ? dsOpsEditingMember : dsOpsNewMember;

      if (!member.name || !member.server || !member.alliance) {
          setNotification({ message: "Name, Server, and Alliance are required", type: 'error' });
          return;
      }

      setIsProcessing(true);
      try {
          const payload = {
              action: isEditing ? 'edit_member' : 'add_member',
              oldName: isEditing ? dsOpsEditingMember.originalName : undefined,
              rank: member.rank,
              name: member.name,
              alliance: member.alliance,
              server: member.server,
              thp: member.thp,
              sq1: member.sq1,
              sq2: member.sq2,
              sq3: member.sq3
          };

          const action = isEditing ? 'edit_member' : 'add_member';
          const res = await fetch(`${dsManagerUrl}?action=${action}`, {
              method: 'POST',
              redirect: 'follow',
              headers: { 'Content-Type': 'text/plain' },
              body: JSON.stringify(payload)
          });
          const json = await res.json();
          if (json.status) {
              setNotification({ message: json.status, type: 'success' });
              setDsOpsEditingMember(null);
              setDsOpsNewMember({ rank: '', name: '', alliance: '', thp: '', server: '', sq1: '', sq2: '', sq3: '' });
              fetchDsOpsData();
          } else {
              if (json.error === "Invalid Action") {
                  throw new Error("Script outdated. Please update DS Manager script.");
              }
              throw new Error(json.error || "Unknown Error");
          }
      } catch (e: any) {
          setNotification({ message: `Save Failed: ${e.message}`, type: 'error' });
      } finally {
          setIsProcessing(false);
      }
  };

  const handleDeleteDsMember = async (name: string) => {
      if (!dsManagerUrl) return;
      setConfirmModal({
          isOpen: true,
          title: "Delete DS Member",
          message: `Are you sure you want to remove '${name}' from DS database?`,
          type: 'danger',
          onConfirm: async () => {
              setIsProcessing(true);
              try {
                  const res = await fetch(`${dsManagerUrl}?action=delete_member`, {
                      method: 'POST',
                      redirect: 'follow',
                      headers: { 'Content-Type': 'text/plain' },
                      body: JSON.stringify({ action: 'delete_member', name })
                  });
                  const json = await res.json();
                  if (json.status) {
                      setNotification({ message: json.status, type: 'success' });
                      fetchDsOpsData();
                  } else {
                      if (json.error === "Invalid Action") {
                          throw new Error("Script outdated. Please update DS Manager script.");
                      }
                      throw new Error(json.error || "Unknown Error");
                  }
              } catch (e: any) {
                  setNotification({ message: `Delete Failed: ${e.message}`, type: 'error' });
              } finally {
                  setIsProcessing(false);
                  setConfirmModal(null);
              }
          }
      });
  };

  const dsOpsFilteredMembers = useMemo(() => {
      return dsOpsMembers.filter(m => {
          const mServer = String(m.server || m.Server || '');
          const mAlliance = String(m.alliance || m.Alliance || '');

          // Server/Alliance filter
          if (dsOpsSelectedServer && mServer !== dsOpsSelectedServer) return false;
          if (dsOpsSelectedAlliance && mAlliance !== dsOpsSelectedAlliance) return false;

          // Role restriction
          if (userRole === 'Leader') {
              if (mServer !== String(currentUser?.allowedServer)) return false;
              if (mAlliance !== String(currentUser?.allowedAlliance)) return false;
          }
          
          if (!dsOpsSearch) return true;
          const s = dsOpsSearch.toLowerCase();
          const name = String(m.name || m.Name || '').toLowerCase();
          const alliance = mAlliance.toLowerCase();
          const server = mServer.toLowerCase();
          return name.includes(s) || alliance.includes(s) || server.includes(s);
      });
  }, [dsOpsMembers, dsOpsSearch, userRole, currentUser, dsOpsSelectedServer, dsOpsSelectedAlliance]);

  const dsOpsAvailableServers = useMemo(() => {
      const s = new Set<string>(dsOpsMembers.map(m => String(m.server || m.Server || '')).filter(Boolean));
      return Array.from(s).sort((a, b) => parseInt(a) - parseInt(b));
  }, [dsOpsMembers]);

  const dsOpsAvailableAlliances = useMemo(() => {
      let filtered = dsOpsMembers;
      if (dsOpsSelectedServer) {
          filtered = filtered.filter(m => String(m.server || m.Server || '') === dsOpsSelectedServer);
      }
      const s = new Set<string>(filtered.map(m => String(m.alliance || m.Alliance || '')).filter(Boolean));
      return Array.from(s).sort();
  }, [dsOpsMembers, dsOpsSelectedServer]);

  // Filtered Users Logic
  const filteredUsers = useMemo(() => {
      return allUsers.filter(user => {
          const s = userSearchTerm.toLowerCase();
          const name = String(user.name || '').toLowerCase();
          const role = String(user.role || '').toLowerCase();
          const matchesSearch = name.includes(s) || role.includes(s);
          
          let matchesDate = true;
          if (userDateFilter) {
              if (!user.lastLogin) matchesDate = false;
              else {
                  const lastActive = new Date(user.lastLogin);
                  const filterDate = new Date(userDateFilter);
                  // Check if active ON or AFTER the filter date
                  matchesDate = lastActive >= filterDate;
              }
          }

          return matchesSearch && matchesDate;
      });
  }, [allUsers, userSearchTerm, userDateFilter]);

  const handleBulkRoleChange = async () => {
      if (selectedUserIds.length === 0) return;
      
      setConfirmModal({
          isOpen: true,
          title: "Bulk Role Update",
          message: `Are you sure you want to change the role of ${selectedUserIds.length} users to '${bulkRole}'?`,
          type: 'warning',
          onConfirm: async () => {
              setIsProcessing(true);
              try {
                  // Update local
                  const updates = selectedUserIds.map(name => ({ name, role: bulkRole }));
                  updates.forEach(u => updateLocalUser(u.name, { role: u.role }));
                  
                  // Update cloud
                  if (userDbUrl) {
                      for (const name of selectedUserIds) {
                          try {
                              const res = await fetch(userDbUrl, {
                                  method: 'POST',
                                  redirect: 'follow',
                                  headers: { 'Content-Type': 'text/plain' },
                                  body: JSON.stringify({ 
                                      action: 'update_user_permissions', 
                                      name: name, 
                                      role: bulkRole 
                                  })
                              });
                              const json = await res.json();
                              if (json.result !== "Permissions Updated") {
                                  console.warn(`Failed to update ${name}: ${json.result}`);
                              }
                          } catch (err) {
                              console.warn(`Fetch failed for ${name}`, err);
                          }
                      }
                  } else {
                      setNotification({message: "Cloud Sync Skipped: No Script URL", type: 'warning'});
                  }
                  
                  setNotification({message: "Bulk update complete", type: 'success'});
                  setSelectedUserIds([]);
              } catch (e) {
                  console.error("Bulk update error", e);
                  const msg = e instanceof Error ? e.message : "Network Error";
                  setNotification({
                      message: msg.includes("Unknown Action") 
                          ? "Script Error: Redeploy Google Script as New Version" 
                          : "An error occurred during bulk update", 
                      type: 'error'
                  });
              } finally {
                  setIsProcessing(false);
                  setConfirmModal(null);
              }
          }
      });
  };

  const toggleUserSelection = (name: string) => {
      if (selectedUserIds.includes(name)) {
          setSelectedUserIds(prev => prev.filter(id => id !== name));
      } else {
          setSelectedUserIds(prev => [...prev, name]);
      }
  };

  const handleSelectAllUsers = () => {
      if (selectedUserIds.length === filteredUsers.length) {
          setSelectedUserIds([]);
      } else {
          setSelectedUserIds(filteredUsers.map(u => u.name));
      }
  };

  // User Management
  const handleAddNewUser = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newUser.name || !newUser.pass) {
          setNotification({message: "Username and Password required", type: 'error'});
          return;
      }
      
      const userToAdd = {
          name: newUser.name,
          pass: newUser.pass,
          role: newUser.role,
          created: new Date().toISOString(),
          loginCount: 0,
          lastLogin: '',
          allowedServer: newUser.role === 'Leader' ? newUser.allowedServer : undefined,
          allowedAlliance: newUser.role === 'Leader' ? newUser.allowedAlliance : undefined
      };

      addUser(userToAdd);
      
      if (userDbUrl) {
          try {
              await fetch(userDbUrl, {
                  method: 'POST',
                  redirect: 'follow',
                  headers: { 'Content-Type': 'text/plain' },
                  body: JSON.stringify({ 
                      action: 'add_user', 
                      name: newUser.name, 
                      pass: newUser.pass, 
                      role: newUser.role,
                      allowedServer: userToAdd.allowedServer,
                      allowedAlliance: userToAdd.allowedAlliance
                  })
              });
          } catch(e) { console.warn("Failed to sync user add", e); }
      }

      setNewUser({ name: '', pass: '', role: 'Normal User', allowedServer: '', allowedAlliance: '' });
      setNotification({message: "User added successfully", type: 'success'});
      addLogEntry(`added user account: ${newUser.name}`);
  };

  const handleDeleteUser = (name: string) => {
      if (name === currentUser?.name) {
          setNotification({message: "Cannot delete your own account", type: 'error'});
          return;
      }
      setConfirmModal({
          isOpen: true,
          title: "Delete User",
          message: `Are you sure you want to remove user '${name}'?`,
          type: 'danger',
          onConfirm: async () => {
              deleteUser(name);
              if (userDbUrl) {
                  try {
                      await fetch(userDbUrl, {
                          method: 'POST',
                          redirect: 'follow',
                          headers: { 'Content-Type': 'text/plain' },
                          body: JSON.stringify({ action: 'delete_user', name })
                      });
                  } catch(e) { console.warn("Failed to sync user delete", e); }
              }
              setNotification({message: "User deleted", type: 'success'});
              addLogEntry(`deleted user account: ${name}`);
              setConfirmModal(null);
          }
      });
  };

  const handleUpdateUser = async () => {
      if (!editingUser) return;
      
      setConfirmModal({
          isOpen: true,
          title: "Confirm User Update",
          message: `Are you sure you want to update permissions for user '${editingUser.name}'?`,
          type: 'warning',
          onConfirm: async () => {
              setIsProcessing(true);
              try {
                  const updates = {
                      role: editingUser.role,
                      allowedServer: editingUser.role === 'Leader' ? editingUser.allowedServer : undefined,
                      allowedAlliance: editingUser.role === 'Leader' ? editingUser.allowedAlliance : undefined
                  };

                  updateLocalUser(editingUser.name, updates);

                  if (userDbUrl) {
                      const res = await fetch(userDbUrl, {
                          method: 'POST',
                          redirect: 'follow',
                          headers: { 'Content-Type': 'text/plain' },
                          body: JSON.stringify({ 
                              action: 'update_user_permissions', 
                              name: editingUser.name, 
                              role: editingUser.role,
                              allowedServer: updates.allowedServer || "",
                              allowedAlliance: updates.allowedAlliance || ""
                          })
                      });
                      const json = await res.json();
                      if (json.result !== "Permissions Updated") {
                          throw new Error(json.result || "Unknown Script Error");
                      }
                  } else {
                      setNotification({message: "Cloud Sync Skipped: No Script URL", type: 'warning'});
                  }

                  setNotification({message: "User updated successfully", type: 'success'});
                  addLogEntry(`updated permissions for user: ${editingUser.name}`);
                  setEditingUser(null);
              } catch(e) { 
                  console.warn("Failed to sync user update", e);
                  const msg = e instanceof Error ? e.message : "Network Error";
                  setNotification({
                      message: msg.includes("Unknown Action") 
                          ? "Script Error: Redeploy Google Script as New Version" 
                          : `Cloud Sync Failed: ${msg}`, 
                      type: 'error'
                  });
              } finally {
                  setIsProcessing(false);
                  setConfirmModal(null);
              }
          }
      });
  };

  // Profile Management
  const handlePasswordChange = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!passwordForm.oldPass || !passwordForm.newPass || !passwordForm.confirmPass) {
          setNotification({message: "All fields are required", type: 'error'});
          return;
      }
      if (passwordForm.newPass !== passwordForm.confirmPass) {
          setNotification({message: "New passwords do not match", type: 'error'});
          return;
      }
      
      setIsProcessing(true);
      try {
          // Update Local
          updateLocalUser(currentUser!.name, { pass: passwordForm.newPass });

          if (userDbUrl) {
              const res = await fetch(userDbUrl, {
                  method: 'POST',
                  redirect: 'follow',
                  headers: { 'Content-Type': 'text/plain' },
                  body: JSON.stringify({ 
                      action: 'change_password', 
                      name: currentUser!.name, 
                      oldPass: passwordForm.oldPass, 
                      newPass: passwordForm.newPass 
                  })
              });
              const json = await res.json();
              if (json.result === 'Password Changed') {
                  setNotification({message: "Password changed successfully", type: 'success'});
                  setPasswordForm({ oldPass: '', newPass: '', confirmPass: '' });
              } else {
                  setNotification({message: json.result || "Failed to change password", type: 'error'});
              }
          } else {
              setNotification({message: "Password updated locally (Cloud Sync Disabled)", type: 'success'});
              setPasswordForm({ oldPass: '', newPass: '', confirmPass: '' });
          }
      } catch (e) {
          setNotification({message: "Error updating password", type: 'error'});
      } finally {
          setIsProcessing(false);
      }
  };

  const handleNameChange = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!nameForm.newName.trim()) {
          setNotification({message: "New name required", type: 'error'});
          return;
      }

      setIsProcessing(true);
      try {
          const oldName = currentUser!.name;
          updateLocalUser(oldName, { name: nameForm.newName });

          if (userDbUrl) {
              const res = await fetch(userDbUrl, {
                  method: 'POST',
                  redirect: 'follow',
                  headers: { 'Content-Type': 'text/plain' },
                  body: JSON.stringify({ 
                      action: 'change_name', 
                      oldName: oldName, 
                      newName: nameForm.newName 
                  })
              });
              const json = await res.json();
              setNotification({message: json.result || "Name updated", type: 'success'});
          } else {
              setNotification({message: "Name updated locally", type: 'success'});
          }
          setNameForm({ newName: '' });
      } catch(e) {
          setNotification({message: "Error updating name", type: 'error'});
      } finally {
          setIsProcessing(false);
      }
  };

  // --- INITIALIZATION ---
  useEffect(() => {
    const initData = async () => {
        const logsData = localStorage.getItem(LOGS_KEY);
        const messagesData = localStorage.getItem(MESSAGES_KEY);
        
        try {
            setLogs(logsData ? JSON.parse(logsData) : []);
        } catch (e) { setLogs([]); }
        
        try {
            setMessages(messagesData ? JSON.parse(messagesData) : []);
        } catch (e) { setMessages([]); }

        try {
            // Initial syncs
            if (activeTab === 'data' && userRole === 'Admin') {
                fetchFromCloud(true).then(res => {
                    if (res.success) setPlayers(res.data);
                });
                fetchBackupTime();
            }
        } catch (e) {}
    };
    initData();

    const handleStorageChange = (e: StorageEvent) => {
        try {
            if (e.key === LOGS_KEY && e.newValue) setLogs(JSON.parse(e.newValue));
            if (e.key === MESSAGES_KEY && e.newValue) setMessages(JSON.parse(e.newValue));
        } catch (err) {}
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  useEffect(() => {
      if (activeTab === 'logs' && userRole === 'Admin') fetchLogsFromCloud();
      if (activeTab === 'users' && userRole === 'Admin') fetchUsers();
      if ((activeTab === 'data' || activeTab === 'ds-ops') && (userRole === 'Admin' || userRole === 'Leader')) {
          fetchFromCloud(true).then(res => {
              if (res.success) setPlayers(res.data);
          });
      }
  }, [activeTab, userRole]);

  useEffect(() => {
    if (notification) {
        const timer = setTimeout(() => setNotification(null), 5000);
        return () => clearTimeout(timer);
    }
  }, [notification]);

  const serverStats = useMemo(() => {
    const stats: Record<string, { count: number, fresh: boolean }> = {};
    const now = new Date();
    players.forEach(p => {
        if (!stats[p.server]) stats[p.server] = { count: 0, fresh: false };
        stats[p.server].count++;
        if (!stats[p.server].fresh) {
            const date = new Date(p.lastUpdated || now.toISOString());
            const diffTime = now.getTime() - date.getTime();
            const diffDays = diffTime / (1000 * 3600 * 24);
            if (diffDays < 7) stats[p.server].fresh = true;
        }
    });
    return Object.entries(stats).sort((a,b) => b[1].count - a[1].count);
  }, [players]);

  const rapidFilteredPlayers = useMemo(() => {
      let filtered = [...players];
      if (rapidSearch) {
          const lowerRapid = rapidSearch.toLowerCase();
          filtered = filtered.filter(p => 
              String(p.name || '').toLowerCase().includes(lowerRapid) ||
              String(p.alliance || '').toLowerCase().includes(lowerRapid) ||
              String(p.server || '').includes(lowerRapid)
          );
      }
      if (rapidShowAdvanced) {
          if (rapidMinPower) {
              const minInput = parseFloat(rapidMinPower.replace(/,/g, ''));
              if (!isNaN(minInput)) filtered = filtered.filter(p => p.power >= minInput * 1000000);
          }
          if (rapidMaxPower) {
              const maxInput = parseFloat(rapidMaxPower.replace(/,/g, ''));
              if (!isNaN(maxInput)) filtered = filtered.filter(p => p.power <= maxInput * 1000000);
          }
          if (rapidServerFilter) {
              filtered = filtered.filter(p => p.server.includes(rapidServerFilter));
          }
      }
      return filtered.slice(0, 100);
  }, [players, rapidSearch, rapidShowAdvanced, rapidMinPower, rapidMaxPower, rapidServerFilter]);

  const getStatusColor = () => {
      switch(cloudStatus) {
          case 'verified': return 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)] scale-100';
          case 'syncing': return 'bg-amber-500 animate-pulse shadow-[0_0_12px_rgba(245,158,11,0.8)] scale-110';
          case 'error': return 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]';
          default: return 'bg-slate-500';
      }
  };

  const getLogSyncColor = () => {
      switch(logSyncStatus) {
          case 'success': return 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)] scale-100';
          case 'syncing': return 'bg-amber-500 animate-pulse shadow-[0_0_12px_rgba(245,158,11,0.8)] scale-110';
          default: return 'bg-slate-500';
      }
  };

  const getScriptTemplate = () => {
      switch(showScriptModal.type) {
          case 'user': return USER_SCRIPT_TEMPLATE;
          case 'logs': return LOGS_SCRIPT_TEMPLATE;
          case 'ds': return DS_MANAGER_SCRIPT_TEMPLATE;
          default: return DATA_SCRIPT_TEMPLATE;
      }
  };

  const getScriptTitle = () => {
      switch(showScriptModal.type) {
          case 'user': return "User Database Script";
          case 'logs': return "Logs & Messages Script";
          case 'ds': return "DS/CS Manager Script";
          default: return "Data Hub Script";
      }
  };

  return (
    <div className="flex flex-col h-full w-full bg-[#020617] text-white font-sans overflow-hidden relative">
        {/* Loading Overlay */}
        {isProcessing && (
            <div className="absolute inset-0 z-[3000] bg-black/80 backdrop-blur-md flex flex-col items-center justify-center animate-fadeIn p-8">
                <div className="w-20 h-20 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-6"></div>
                <h3 className="text-2xl font-black text-white uppercase tracking-widest animate-pulse mb-6">Processing...</h3>
            </div>
        )}

        {/* Tab Navigation */}
        <div className="h-12 bg-[#0a1120] border-b border-slate-800 flex items-center gap-1 shrink-0 shadow-lg z-20 px-1 overflow-x-hidden w-full">
            {[
                { id: 'profile', label: 'Profile' },
                ...(userRole === 'Admin' ? [
                    { id: 'logs', label: 'Logs' },
                    { id: 'users', label: 'Users' },
                    { id: 'data', label: 'Data Hub' },
                    { id: 'config', label: 'Config' }
                ] : []),
                ...((userRole === 'Leader' || userRole === 'Admin') ? [
                    { id: 'ds-ops', label: 'DS/CS Ops' }
                ] : [])
            ].map((tab) => (
                <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    onMouseEnter={() => sounds.hover()}
                    className={`relative flex-1 min-w-0 px-1 py-2 text-[8px] md:text-[10px] font-black uppercase tracking-wide rounded-sm transition-colors whitespace-nowrap z-10 ${activeTab === tab.id ? 'text-white' : 'text-slate-500 hover:text-white'}`}
                >
                    {activeTab === tab.id && (
                        <motion.div
                            layoutId="activeTab"
                            className="absolute inset-0 bg-amber-600 rounded-sm -z-10 shadow-lg"
                            transition={{ type: "spring", stiffness: 500, damping: 30 }}
                        />
                    )}
                    {tab.label}
                </button>
            ))}
        </div>

        <div className="flex-1 flex flex-col overflow-y-auto custom-scrollbar p-2 animate-fadeIn w-full">
            
            {/* TAB: DATA OPS (Admin Only) */}
            {activeTab === 'data' && userRole === 'Admin' && (
                <div className="animate-fadeIn space-y-2">
                    {/* Header for Data Hub Actions */}
                    <div className="flex items-center gap-1 bg-[#0a1120] p-2 rounded-md border border-slate-800 shadow-xl overflow-x-auto no-scrollbar flex-nowrap">
                        {/* Backup */}
                        <button onClick={handleBackup} onMouseEnter={() => sounds.hover()} className="px-2 h-8 bg-slate-900/50 hover:bg-slate-800 text-slate-400 rounded-sm text-[9px] font-black uppercase tracking-widest border border-slate-700 transition-all flex items-center shrink-0">
                            <i className="fa-solid fa-floppy-disk mr-1.5"></i> Backup
                        </button>

                        {/* Restore */}
                        <button onClick={handleRestore} onMouseEnter={() => sounds.hover()} className="px-2 h-8 bg-blue-900/20 hover:bg-blue-900/40 text-blue-400 rounded-sm text-[9px] font-black uppercase tracking-widest border border-blue-500/20 transition-all flex items-center shrink-0">
                            <i className="fa-solid fa-rotate mr-1.5"></i> Restore
                        </button>

                        {/* Date Label */}
                        {lastBackupTime && lastBackupTime !== "Never" && (
                            <span className="text-[9px] font-mono text-emerald-500 bg-emerald-900/10 px-2 h-8 rounded border border-emerald-500/20 flex items-center whitespace-nowrap font-bold shrink-0 ml-auto mr-2">
                                <i className="fa-regular fa-calendar-check mr-1.5"></i>
                                {formatBackupDate(lastBackupTime)}
                            </span>
                        )}

                        {/* Cloud Status Button */}
                        <button
                            onClick={() => fetchFromCloud(false)}
                            onMouseEnter={() => sounds.hover()}
                            className={`flex items-center gap-2 px-3 h-8 rounded-sm border shadow-sm transition-all active:scale-95 shrink-0 group ${!lastBackupTime ? 'ml-auto' : ''} ${cloudStatus === 'syncing' ? 'bg-blue-900/20 border-blue-500/30' : 'bg-slate-900 border-slate-800 hover:border-slate-700'}`}
                            title="Click to Refresh"
                        >
                            <i className={`fa-solid fa-cloud text-xs transition-colors ${cloudStatus === 'syncing' ? 'text-blue-400 animate-pulse' : cloudStatus === 'verified' ? 'text-emerald-500' : cloudStatus === 'error' ? 'text-red-400' : 'text-slate-500 group-hover:text-slate-400'}`}></i>
                            <div className={`w-2 h-2 rounded-full transition-all duration-300 ${getStatusColor()}`}></div>
                        </button>
                    </div>

                    {/* Data Ops Content */}
                    <div className="grid grid-cols-12 gap-2">
                        {/* ... (Existing Data Ops content remains same, omitted for brevity, but logically present) ... */}
                        <div className="col-span-12 md:col-span-4 space-y-2">
                            {/* Weekly Growth Settings */}
                            <div className="bg-[#0a1120] border border-slate-800 rounded-md px-3 py-[3px] shadow-xl">
                                <div className="flex items-center justify-between"><label className="text-[10px] font-bold text-blue-400 uppercase">Weekly Power Growth (%)</label><div className="flex items-center w-32 justify-end"><input type="number" value={growthInput} onChange={(e) => setGrowthInput(e.target.value)} className="w-[50px] bg-[#050911] border border-slate-700 rounded-l-sm px-1 text-sm font-bold text-white outline-none focus:border-blue-500 text-center h-[25px]" /><button onClick={handleApplyGrowth} onMouseEnter={() => sounds.hover()} className="bg-blue-600 hover:bg-blue-500 text-white px-3 h-[25px] rounded-r-sm border border-blue-500 transition-colors"><i className="fa-solid fa-save"></i></button></div></div>
                            </div>

                            {/* Active Front Lines (Server Management) */}
                            <div className="bg-[#0a1120] border border-slate-800 rounded-md p-2 shadow-xl flex flex-col h-[15rem] relative overflow-hidden">
                                {/* Background Glow */}
                                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-red-500 opacity-50 animate-pulse"></div>
                                <div className="flex justify-between items-center mb-1">
                                    <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Active Front Lines</h3>
                                </div>
                                <div className="flex flex-col gap-0.5 mb-0.5">
                                    <div className="flex gap-1">
                                        <select value={selectedServerForOps} onChange={(e) => setSelectedServerForOps(e.target.value)} className="bg-[#050911] border border-slate-700 rounded-sm text-[10px] font-bold text-white px-1 h-7 w-20 outline-none"><option value="">Select...</option>{serverStats.map(([svr]) => <option key={svr} value={svr}>{svr}</option>)}</select>
                                        <button onClick={handleDeleteServer} onMouseEnter={() => sounds.hover()} className="bg-red-900/30 text-red-400 border border-red-900/50 hover:bg-red-900/50 w-7 h-7 rounded-sm text-[10px] font-black transition-all flex items-center justify-center shrink-0 aspect-square" title="Delete Server"><i className="fa-solid fa-trash-can"></i></button>
                                        {deletedServerBackup && <button onClick={handleUndoDeleteServer} onMouseEnter={() => sounds.hover()} className="bg-blue-900/30 text-blue-400 border border-blue-900/50 hover:bg-blue-900/50 w-7 h-7 rounded-sm text-[10px] font-black transition-all flex items-center justify-center shrink-0 aspect-square" title="Undo Server Delete"><i className="fa-solid fa-rotate-left"></i></button>}
                                        <input type="date" value={dateOverrideInput} onChange={(e) => setDateOverrideInput(e.target.value)} className="bg-[#050911] border border-slate-700 rounded-sm text-[10px] font-bold text-white px-2 h-7 flex-1 outline-none min-w-0" />
                                        <button onClick={handleUpdateServerDate} onMouseEnter={() => sounds.hover()} className="bg-amber-600/20 text-amber-500 border border-amber-500/50 hover:bg-amber-600/30 w-7 h-7 rounded-sm text-[10px] font-black transition-all flex items-center justify-center shrink-0 aspect-square" title="Update Server Date to NOW"><i className="fa-solid fa-calendar-check"></i></button>
                                    </div>
                                    <div className="flex gap-1">
                                        <button onClick={() => csvInputRef.current?.click()} onMouseEnter={() => sounds.hover()} className="bg-emerald-600 hover:bg-emerald-500 text-white flex-1 h-7 rounded-sm text-[9px] font-black uppercase transition-all shadow-lg flex items-center justify-center gap-1"><i className="fa-solid fa-file-import"></i> CSV</button>
                                        <input ref={csvInputRef} type="file" accept=".csv,.txt" onChange={handleCsvUpload} className="hidden" />
                                        <button onClick={() => handleExportData(false)} onMouseEnter={() => sounds.hover()} className="bg-blue-600 hover:bg-blue-500 text-white flex-1 h-7 rounded-sm text-[9px] font-black uppercase transition-all">EXP. SEL</button>
                                        <button onClick={() => handleExportData(true)} onMouseEnter={() => sounds.hover()} className="bg-slate-700 hover:bg-slate-600 text-white flex-1 h-7 rounded-sm text-[9px] font-black uppercase transition-all border border-slate-600">EXP. ALL</button>
                                    </div>
                                </div>
                                <div className="flex-1 overflow-y-auto custom-scrollbar grid grid-cols-2 gap-0.5 pr-1 content-start">
                                    {serverStats.map(([server, { count, fresh }]) => (
                                        <div key={server} className="flex justify-between items-center bg-[#050911] border border-slate-800 px-2 py-0.5 rounded-sm group hover:border-slate-600 transition-colors h-7">
                                            <div className="flex items-center space-x-1.5 min-w-0">
                                                <div className={`w-1.5 h-1.5 ${fresh ? 'bg-emerald-500' : 'bg-red-500'} rounded-full shrink-0`}></div>
                                                <span className="text-[10px] font-bold text-white truncate">S-{server}</span>
                                            </div>
                                            <span className="text-[9px] font-mono text-slate-500 group-hover:text-blue-400">{count} members</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                        
                        <div className="col-span-12 md:col-span-8 space-y-2">
                            <div className="bg-[#0a1120] border border-slate-800 rounded-md p-2 shadow-xl">
                                <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">New Entry</h3>
                                <form onSubmit={handleAddEntry} className="space-y-1">
                                    <div className="grid grid-cols-4 gap-1">
                                        <input value={newEntry.name} onChange={e => setNewEntry({...newEntry, name: e.target.value})} placeholder="Name" className="bg-[#050911] border border-slate-700 rounded-sm p-1.5 text-xs font-bold text-white outline-none focus:border-blue-500" required />
                                        <input value={newEntry.alliance} onChange={e => setNewEntry({...newEntry, alliance: e.target.value})} placeholder="Alliance" className="bg-[#050911] border border-slate-700 rounded-sm p-1.5 text-xs font-bold text-white outline-none focus:border-blue-500" required />
                                        <input value={newEntry.power} onChange={e => setNewEntry({...newEntry, power: e.target.value})} type="number" placeholder="Power" className="bg-[#050911] border border-slate-700 rounded-sm p-1.5 text-xs font-bold text-white outline-none focus:border-blue-500" required />
                                        <input value={newEntry.server} onChange={e => setNewEntry({...newEntry, server: e.target.value})} placeholder="Server" className="bg-[#050911] border border-slate-700 rounded-sm p-1.5 text-xs font-bold text-white outline-none focus:border-blue-500" required />
                                    </div>
                                    <button type="submit" onMouseEnter={() => sounds.hover()} className="w-full py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-sm text-[10px] font-black uppercase tracking-[0.2em] shadow-lg shadow-blue-900/20 transition-all active:scale-[0.99]">Authorize Ingress & Save</button>
                                </form>
                            </div>
                            <div className="bg-[#0a1120] border border-slate-800 rounded-md p-3 shadow-xl flex flex-col h-[26rem]">
                                <div className="flex flex-col space-y-1 mb-2">
                                    <div className="flex justify-between items-center">
                                        <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Rapid Records Editor</h3>
                                        <div className="flex gap-2">
                                            {rapidSelectedIds.length > 0 && (
                                                <button onClick={handleRapidSelectAll} onMouseEnter={() => sounds.hover()} className="text-[9px] font-bold text-blue-400 uppercase hover:text-blue-300">
                                                    {rapidSelectedIds.length} Selected (Clear)
                                                </button>
                                            )}
                                            <button onClick={() => setRapidShowAdvanced(!rapidShowAdvanced)} onMouseEnter={() => sounds.hover()} className="text-[9px] font-bold text-slate-400 uppercase hover:text-slate-200">
                                                {rapidShowAdvanced ? 'Hide Filters' : 'Filters'}
                                            </button>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <input type="text" value={rapidSearchInput} onChange={(e) => setRapidSearchInput(e.target.value)} placeholder="Search..." className="bg-[#050911] border border-slate-700 rounded-sm px-3 py-1.5 text-[10px] font-bold text-white outline-none focus:border-blue-500 flex-1" />
                                    </div>
                                    
                                    {rapidShowAdvanced && (
                                        <div className="grid grid-cols-3 gap-2 animate-fadeIn bg-slate-900/30 p-2 rounded-sm border border-slate-800">
                                            <input type="number" value={rapidMinPower} onChange={(e) => setRapidMinPower(e.target.value)} className="bg-[#050911] border border-slate-700 rounded px-2 py-1 text-[10px] text-white outline-none" placeholder="Min Power (M)" />
                                            <input type="number" value={rapidMaxPower} onChange={(e) => setRapidMaxPower(e.target.value)} className="bg-[#050911] border border-slate-700 rounded px-2 py-1 text-[10px] text-white outline-none" placeholder="Max Power (M)" />
                                            <input type="text" value={rapidServerFilter} onChange={(e) => setRapidServerFilter(e.target.value)} className="bg-[#050911] border border-slate-700 rounded px-2 py-1 text-[10px] text-white outline-none" placeholder="Server" />
                                        </div>
                                    )}

                                    {rapidSelectedIds.length > 0 && (
                                        <div className="flex flex-col gap-2 bg-blue-900/20 p-2 rounded-sm border border-blue-800/50 animate-fadeIn">
                                            <div className="flex gap-2">
                                                <input type="text" value={bulkAllianceInput} onChange={(e) => setBulkAllianceInput(e.target.value)} className="bg-[#050911] border border-slate-700 rounded px-2 py-1 text-[10px] text-white outline-none flex-1" placeholder="New Alliance" />
                                                <button onClick={() => handleBulkUpdate('alliance')} onMouseEnter={() => sounds.hover()} className="bg-blue-600 hover:bg-blue-500 text-white px-3 py-1 rounded text-[9px] font-bold uppercase">Apply All</button>
                                            </div>
                                            <div className="flex gap-2">
                                                <input type="text" value={bulkServerInput} onChange={(e) => setBulkServerInput(e.target.value)} className="bg-[#050911] border border-slate-700 rounded px-2 py-1 text-[10px] text-white outline-none flex-1" placeholder="New Server" />
                                                <button onClick={() => handleBulkUpdate('server')} onMouseEnter={() => sounds.hover()} className="bg-blue-600 hover:bg-blue-500 text-white px-3 py-1 rounded text-[9px] font-bold uppercase">Apply All</button>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="flex-1 overflow-hidden border border-slate-800 rounded-md bg-[#050911]">
                                    <div className="h-full overflow-y-auto custom-scrollbar">
                                        <table className="w-full text-left table-fixed">
                                            <thead className="bg-[#0f172a] text-[9px] font-black text-slate-500 uppercase sticky top-0 z-10">
                                                <tr>
                                                    <th className="p-1 w-6 text-center border-b border-slate-800"><input type="checkbox" checked={rapidSelectedIds.length > 0 && rapidSelectedIds.length === rapidFilteredPlayers.length} onChange={handleRapidSelectAll} className="cursor-pointer" /></th>
                                                    <th className="px-1 py-1.5 border-b border-slate-800 w-auto">Name</th>
                                                    <th className="px-1 py-1.5 border-b border-slate-800 w-12">ALLI..</th>
                                                    <th className="px-1 py-1.5 border-b border-slate-800 w-20 text-center">Power</th>
                                                    <th className="px-1 py-1.5 border-b border-slate-800 w-10">Svr</th>
                                                    <th className="px-1 py-1.5 border-b border-slate-800 text-center w-14">Act</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-800/50 text-[10px] font-bold">
                                            {rapidFilteredPlayers.map(p => (
                                                <tr key={p.id} className={`hover:bg-slate-800/30 ${rapidSelectedIds.includes(p.id) ? 'bg-blue-900/10' : ''}`}>
                                                    <td className="p-1 text-center"><input type="checkbox" checked={rapidSelectedIds.includes(p.id)} onChange={() => toggleRapidSelection(p.id)} className="cursor-pointer" /></td>
                                                    {editingRowId === p.id ? (
                                                        <>
                                                            <td className="p-1"><input value={editFormData.name} onChange={e => setEditFormData({...editFormData, name: e.target.value})} className="w-full bg-slate-800 border border-slate-600 rounded px-1 text-white text-[10px]" /></td>
                                                            <td className="p-1"><input value={editFormData.alliance} onChange={e => setEditFormData({...editFormData, alliance: e.target.value})} className="w-full bg-slate-800 border border-slate-600 rounded px-1 text-white text-[10px]" /></td>
                                                            <td className="p-1"><input type="number" value={editFormData.power} onChange={e => setEditFormData({...editFormData, power: Number(e.target.value)})} className="w-full bg-slate-800 border border-slate-600 rounded px-1 text-white text-[10px]" /></td>
                                                            <td className="p-1"><input value={editFormData.server} onChange={e => setEditFormData({...editFormData, server: e.target.value})} className="w-full bg-slate-800 border border-slate-600 rounded px-1 text-white text-[10px]" /></td>
                                                            <td className="p-1 text-center flex justify-center gap-2">
                                                                <button onClick={handleSaveEdit} className="text-emerald-400 hover:text-emerald-300"><i className="fa-solid fa-check"></i></button>
                                                                <button onClick={() => setEditingRowId(null)} className="text-red-400 hover:text-red-300"><i className="fa-solid fa-xmark"></i></button>
                                                            </td>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <td className="px-1 py-1 text-blue-300 truncate">{p.name}</td>
                                                            <td className="px-1 py-1 text-slate-400 truncate">{p.alliance}</td>
                                                            <td className="px-1 py-1 text-emerald-500 font-mono text-center">{Math.floor(p.power || 0).toLocaleString()}</td>
                                                            <td className="px-1 py-1 text-slate-500">{p.server}</td>
                                                            <td className="px-1 py-1 text-center flex justify-center gap-3">
                                                                <button onClick={() => handleStartEdit(p)} onMouseEnter={() => sounds.hover()} className="text-blue-500 hover:text-blue-300 transition-colors" title="Edit"><i className="fa-solid fa-pen"></i></button>
                                                                <button onClick={() => handleDelete(p.id)} onMouseEnter={() => sounds.hover()} className="text-red-900 hover:text-red-500 transition-colors" title="Delete"><i className="fa-solid fa-trash-can"></i></button>
                                                            </td>
                                                        </>
                                                    )}
                                                </tr>
                                            ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB: DS OPS (Leader/Admin) */}
            {activeTab === 'ds-ops' && (userRole === 'Leader' || userRole === 'Admin') && (
                <div className="animate-fadeIn space-y-1 max-w-6xl mx-auto px-1 md:px-4 pb-20 overflow-y-auto h-full custom-scrollbar">
                    <div className="bg-[#0a1120] border border-slate-800 rounded-md p-2 md:p-3 shadow-xl relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-red-500 opacity-50 animate-pulse"></div>
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-3 border-b border-slate-800 pb-2">
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 md:w-12 md:h-12 bg-indigo-900/30 rounded-sm flex items-center justify-center border border-indigo-500/30">
                                    <i className="fa-solid fa-chess-rook text-indigo-400 text-lg md:text-xl"></i>
                                </div>
                                <div>
                                    <h3 className="text-lg md:text-xl font-black text-white uppercase tracking-tight">DS/CS Source Control</h3>
                                    <p className="text-[9px] md:text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                                        {userRole === 'Admin' ? 'Full Database Access' : `Restricted: S${currentUser?.allowedServer} [${currentUser?.allowedAlliance}]`}
                                    </p>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1 space-y-0 pt-0">
                                <button
                                    onClick={fetchDsOpsData}
                                    onMouseEnter={() => sounds.hover()}
                                    className={`flex items-center gap-2 px-3 py-2 h-8 rounded-sm border shadow-sm transition-all active:scale-95 group cursor-pointer ${dsSyncStatus === 'syncing' ? 'bg-blue-900/20 border-blue-500/30' : 'bg-slate-900 border-slate-800 hover:border-slate-700'}`}
                                    title="Fetch Cloud Data"
                                >
                                   <i className={`fa-solid fa-cloud text-xs transition-colors ${dsSyncStatus === 'syncing' ? 'text-slate-500 animate-pulse' : dsSyncStatus === 'success' ? 'text-emerald-500' : dsSyncStatus === 'error' ? 'text-red-400' : 'text-slate-500 group-hover:text-slate-400'}`}></i>
                                   <i className={`fa-solid fa-sync text-[10px] transition-all ${dsSyncStatus === 'syncing' ? 'animate-spin text-slate-400' : dsSyncStatus === 'success' ? 'text-emerald-500' : 'text-slate-600'}`}></i>
                                </button>
                                
                                <div className="w-24">
                                    <CustomSelect 
                                        value={dsOpsSelectedServer} 
                                        onChange={setDsOpsSelectedServer} 
                                        options={[{value: '', label: 'Server'}, ...dsOpsAvailableServers.map(s => ({value: s, label: s}))]}
                                        placeholder="Server"
                                    />
                                </div>

                                <div className="w-24">
                                    <CustomSelect 
                                        value={dsOpsSelectedAlliance} 
                                        onChange={setDsOpsSelectedAlliance} 
                                        disabled={!dsOpsSelectedServer}
                                        options={[{value: '', label: 'Alliance'}, ...dsOpsAvailableAlliances.map(a => ({value: a, label: a}))]}
                                        placeholder="Alliance"
                                    />
                                </div>

                                <button 
                                    onClick={() => setDsOpsShowCsvModal(true)}
                                    disabled={!dsOpsSelectedAlliance}
                                    onMouseEnter={() => sounds.hover()}
                                    className="px-3 py-2 h-8 bg-blue-600 hover:bg-blue-500 text-white rounded-sm transition-colors flex items-center gap-2 text-[10px] font-black uppercase disabled:opacity-50"
                                    title="Import CSV"
                                >
                                    <i className="fa-solid fa-file-import text-xs"></i>
                                    <span className="hidden sm:inline">CSV</span>
                                </button>

                            </div>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-1 space-y-0">
                            {/* Member Form */}
                            <div className="lg:col-span-1 space-y-1 bg-slate-900/30 rounded-sm p-1.5 md:p-1.5 border border-slate-800 h-fit">
                                <h4 className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-2 flex items-center gap-1">
                                    <i className="fa-solid fa-user-plus"></i> {dsOpsEditingMember ? 'Edit Member' : 'Add New Member'}
                                </h4>
                                <DsMemberForm 
                                    editingMember={dsOpsEditingMember}
                                    newMember={dsOpsNewMember}
                                    setEditingMember={setDsOpsEditingMember}
                                    setNewMember={setDsOpsNewMember}
                                    onSave={handleSaveDsMember}
                                    userRole={userRole}
                                />
                            </div>

                            {/* Member Table */}
                            <div className="lg:col-span-2 flex flex-col gap-2 h-full">
                                <div className="relative w-full">
                                    <input
                                        type="text"
                                        value={dsOpsSearchInput}
                                        onChange={(e) => setDsOpsSearchInput(e.target.value)}
                                        placeholder="Search members..."
                                        className="w-full bg-[#050911] border border-slate-800 rounded-sm py-1.5 pl-8 pr-2 text-[10px] text-white placeholder-slate-600 focus:border-blue-500/50 outline-none h-8"
                                    />
                                    <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-600"></i>
                                    {dsOpsSearchInput && (
                                        <button onClick={() => { setDsOpsSearchInput(''); setDsOpsSearch(''); }} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-600 hover:text-white">
                                            <i className="fa-solid fa-xmark text-[10px]"></i>
                                        </button>
                                    )}
                                </div>
                                <div className="bg-slate-900/30 rounded-sm border border-slate-800 overflow-hidden flex flex-col max-h-[600px] flex-1">
                                    <div className="overflow-x-auto custom-scrollbar flex-1">
                                    <table className="w-full text-left border-collapse table-fixed">
                                        <thead className="bg-[#0f172a] text-[9px] font-black text-slate-500 uppercase sticky top-0 z-10 shadow-md">
                                            <tr>
                                                <th className="p-0.5 text-center w-[20px] border-b border-slate-800">No.</th>
                                                <th className="p-0.5 text-center border-b border-slate-800 w-[95px]">NAME</th>
                                                <th className="p-0.5 text-center w-[40px] border-b border-slate-800">THP</th>
                                                <th className="p-0.5 text-center w-[35px] border-b border-slate-800 text-blue-400">SQ 1</th>
                                                <th className="p-0.5 text-center w-[35px] border-b border-slate-800 text-blue-300">SQ 2</th>
                                                <th className="p-0.5 text-center w-[35px] border-b border-slate-800 text-blue-200">SQ 3</th>
                                                <th className="p-0.5 text-center w-[35px] border-b border-slate-800">ACT</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-800/50 text-[10px] font-bold text-slate-300">
                                            {dsOpsFilteredMembers.map((m, idx) => (
                                                <tr key={idx} className="hover:bg-slate-800/30 transition-colors h-7">
                                                    <td className="p-0 text-center font-mono text-slate-600 text-[9px]">{m.rank || idx + 1}</td>
                                                    <td className="p-0 text-white truncate px-1 max-w-[95px]">{m.name}</td>
                                                    <td className="p-0 text-center text-emerald-400 font-mono text-[9px]">{(Number(m.thp) / 1000000).toFixed(1)}m</td>
                                                    <td className="p-0 text-center text-blue-400 font-mono text-[9px]">{(Number(m.sq1) / 1000000).toFixed(1)}m</td>
                                                    <td className="p-0 text-center text-blue-300 font-mono text-[9px]">{(Number(m.sq2) / 1000000).toFixed(1)}m</td>
                                                    <td className="p-0 text-center text-blue-200 font-mono text-[9px]">{(Number(m.sq3) / 1000000).toFixed(1)}m</td>
                                                    <td className="p-0 pr-2 text-center">
                                                        <div className="flex justify-center gap-2">
                                                            <button 
                                                                onClick={() => setDsOpsEditingMember({...m, originalName: m.name})}
                                                                onMouseEnter={() => sounds.hover()}
                                                                className="text-blue-500 hover:text-blue-400"
                                                            >
                                                                <i className="fa-solid fa-edit"></i>
                                                            </button>
                                                            <button 
                                                                onClick={() => handleDeleteDsMember(m.name)}
                                                                onMouseEnter={() => sounds.hover()}
                                                                className="text-red-500 hover:text-red-400"
                                                            >
                                                                <i className="fa-solid fa-trash"></i>
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                            {dsOpsFilteredMembers.length === 0 && (
                                                <tr>
                                                    <td colSpan={7} className="p-8 text-center text-slate-500 uppercase text-[10px] font-black tracking-widest">No members found</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                    {/* CSV Import Modal */}
                    <AnimatePresence>
                        {dsOpsShowCsvModal && (
                            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                                <motion.div 
                                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.95, y: 20 }}
                                    className="bg-[#0a1120] border border-slate-800 rounded-md w-full max-w-md overflow-hidden shadow-2xl"
                                >
                                    <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-blue-900/30 rounded-sm flex items-center justify-center border border-blue-500/30">
                                                <i className="fa-solid fa-file-csv text-blue-400 text-xl"></i>
                                            </div>
                                            <div>
                                                <h3 className="text-lg font-black text-white uppercase tracking-tight">Import CSV</h3>
                                                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Bulk Member Upload</p>
                                            </div>
                                        </div>
                                        <button 
                                            onClick={() => setDsOpsShowCsvModal(false)}
                                            className="text-slate-500 hover:text-white transition-colors"
                                        >
                                            <i className="fa-solid fa-times text-xl"></i>
                                        </button>
                                    </div>

                                    <div className="p-6 space-y-4">
                                        <div className="bg-slate-900/50 border border-slate-800 rounded-sm p-4 space-y-2">
                                            <h4 className="text-[10px] font-black text-blue-400 uppercase tracking-widest flex items-center gap-2">
                                                <i className="fa-solid fa-info-circle"></i> CSV Format Instructions
                                            </h4>
                                            <p className="text-[11px] text-slate-400 leading-relaxed">
                                                The CSV file should have the following columns in order:
                                            </p>
                                            <div className="bg-black/40 p-2 rounded font-mono text-[10px] text-emerald-400 border border-emerald-500/20">
                                                No., Name, THP, Sq1, Sq2, Sq3
                                            </div>
                                            <ul className="text-[10px] text-slate-500 space-y-1 list-disc pl-4">
                                                <li>First row can be a header (will be skipped)</li>
                                                <li>Server & Alliance will use current selection: <span className="text-blue-400 font-bold">{dsOpsSelectedServer} [{dsOpsSelectedAlliance}]</span></li>
                                                <li>THP and Squad powers should be raw numbers</li>
                                            </ul>
                                        </div>

                                        <div className="flex flex-col items-center justify-center border-2 border-dashed border-slate-800 rounded-md p-8 hover:border-blue-500/50 transition-colors group cursor-pointer relative">
                                            <input 
                                                type="file" 
                                                accept=".csv"
                                                ref={csvInputRef}
                                                onChange={handleCsvImport}
                                                className="absolute inset-0 opacity-0 cursor-pointer"
                                            />
                                            <i className="fa-solid fa-cloud-arrow-up text-4xl text-slate-700 group-hover:text-blue-500 transition-colors mb-3"></i>
                                            <p className="text-sm font-bold text-slate-400 group-hover:text-white transition-colors">Click to upload CSV</p>
                                            <p className="text-[10px] text-slate-600 uppercase tracking-widest mt-1">Maximum 500 rows</p>
                                        </div>
                                    </div>

                                    <div className="p-4 bg-slate-900/50 border-t border-slate-800 flex justify-end">
                                        <button 
                                            onClick={() => setDsOpsShowCsvModal(false)}
                                            className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-sm text-[10px] font-black uppercase tracking-widest transition-all"
                                        >
                                            Close
                                        </button>
                                    </div>
                                </motion.div>
                            </div>
                        )}
                    </AnimatePresence>
                </div>
            )}

            {/* TAB 4: CONFIG (Admin Only) */}
            {activeTab === 'config' && userRole === 'Admin' && (
                <div className="bg-[#0a1120] border border-slate-800 rounded-md p-4 shadow-xl space-y-6">
                    <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                        <h3 className="text-lg font-black text-white uppercase tracking-tight">Tactical Configuration</h3>
                    </div>

                    {/* Data Hub Config */}
                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <label className="text-[10px] font-bold text-slate-400 uppercase">Data Hub DB Script URL</label>
                            <button onClick={() => setShowScriptModal({ open: true, type: 'data' })} className="text-[9px] text-blue-400 hover:text-blue-300 font-bold uppercase underline">Get Script Code</button>
                        </div>
                        <div className="flex">
                            <input type="text" value={cloudUrl} onChange={(e) => setCloudUrl(e.target.value)} className="w-full bg-[#050911] border border-slate-700 rounded-l-sm py-2 px-3 text-xs font-mono text-slate-300 outline-none focus:border-blue-500" placeholder="https://script.google.com/..." />
                            <button onClick={() => handleSaveUrl(CLOUD_URL_KEY, cloudUrl, setCloudUrl)} onMouseEnter={() => sounds.hover()} className="bg-slate-800 hover:bg-slate-700 text-emerald-400 px-4 rounded-r-sm border border-slate-700 border-l-0 transition-colors"><i className="fa-solid fa-check"></i></button>
                        </div>
                    </div>

                    {/* User DB Config */}
                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <label className="text-[10px] font-bold text-slate-400 uppercase">User Database Script URL</label>
                            <button onClick={() => setShowScriptModal({ open: true, type: 'user' })} className="text-[9px] text-blue-400 hover:text-blue-300 font-bold uppercase underline">Get Script Code</button>
                        </div>
                        <div className="flex">
                            <input type="text" value={userDbUrl} onChange={(e) => setUserDbUrl(e.target.value)} className="w-full bg-[#050911] border border-slate-700 rounded-l-sm py-2 px-3 text-xs font-mono text-slate-300 outline-none focus:border-blue-500" placeholder="https://script.google.com/..." />
                            <button onClick={() => handleSaveUrl(USER_DB_URL_KEY, userDbUrl, setUserDbUrl)} onMouseEnter={() => sounds.hover()} className="bg-slate-800 hover:bg-slate-700 text-emerald-400 px-4 rounded-r-sm border border-slate-700 border-l-0 transition-colors"><i className="fa-solid fa-check"></i></button>
                        </div>
                    </div>

                    {/* Logs DB Config */}
                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <label className="text-[10px] font-bold text-slate-400 uppercase">Logs Database Script URL</label>
                            <button onClick={() => setShowScriptModal({ open: true, type: 'logs' })} className="text-[9px] text-blue-400 hover:text-blue-300 font-bold uppercase underline">Get Script Code</button>
                        </div>
                        <div className="flex">
                            <input type="text" value={logsDbUrl} onChange={(e) => setLogsDbUrl(e.target.value)} className="w-full bg-[#050911] border border-slate-700 rounded-l-sm py-2 px-3 text-xs font-mono text-slate-300 outline-none focus:border-blue-500" placeholder="https://script.google.com/..." />
                            <button onClick={() => handleSaveUrl(LOGS_DB_URL_KEY, logsDbUrl, setLogsDbUrl)} onMouseEnter={() => sounds.hover()} className="bg-slate-800 hover:bg-slate-700 text-emerald-400 px-4 rounded-r-sm border border-slate-700 border-l-0 transition-colors"><i className="fa-solid fa-check"></i></button>
                        </div>
                    </div>

                    {/* DS/CS Script Config */}
                    <div className="space-y-2 pt-4 border-t border-slate-800">
                        <div className="flex justify-between items-center">
                            <label className="text-[10px] font-bold text-indigo-400 uppercase">DS/CS Manager Script URL</label>
                            <button onClick={() => setShowScriptModal({ open: true, type: 'ds' })} className="text-[9px] text-blue-400 hover:text-blue-300 font-bold uppercase underline">Get Script Code</button>
                        </div>
                        <div className="flex">
                            <input type="text" value={dsManagerUrl} onChange={(e) => setDsManagerUrl(e.target.value)} className="w-full bg-[#050911] border border-slate-700 rounded-l-sm py-2 px-3 text-xs font-mono text-slate-300 outline-none focus:border-blue-500" placeholder="https://script.google.com/..." />
                            <button onClick={() => handleSaveUrl(DS_MANAGER_URL_KEY, dsManagerUrl, setDsManagerUrl)} onMouseEnter={() => sounds.hover()} className="bg-slate-800 hover:bg-slate-700 text-emerald-400 px-4 rounded-r-sm border border-slate-700 border-l-0 transition-colors"><i className="fa-solid fa-check"></i></button>
                        </div>
                        <p className="text-[9px] text-slate-500">This URL connects to the DS/CS Manager backend script.</p>
                    </div>
                </div>
            )}

            {/* TAB 1: PROFILE */}
            {activeTab === 'profile' && (
                <div className="max-w-6xl mx-auto animate-fadeIn h-full flex flex-col sm:flex-row gap-2 p-2 sm:p-4">
                    {/* Left Column: Profile Card */}
                    <div className="w-full sm:w-1/3 flex flex-col">
                        <div className="bg-[#0a1120] border border-slate-800 rounded-md p-4 shadow-xl overflow-hidden flex flex-row items-center h-full gap-4 relative">
                            {/* Background Glow */}
                            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-red-500 opacity-50 animate-pulse"></div>
                            
                            {/* Left Side: Identity */}
                            <div className="flex-1 flex flex-col items-center justify-center border-r border-slate-800/50 pr-2">
                                <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center mb-3 border-4 border-slate-700 shadow-2xl relative group shrink-0">
                                    <div className="absolute inset-0 bg-blue-500/20 rounded-full blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                                    <i className={`fa-solid fa-user-astronaut text-4xl relative z-10 ${getRoleColor(userRole)}`}></i>
                                </div>
                                <h2 className="text-xl font-black text-white uppercase tracking-tighter mb-2 text-center leading-none">{currentUser.name}</h2>
                                <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-[0.2em] border shadow-lg ${getRoleBadgeColor(userRole)}`}>{userRole}</span>
                            </div>
                            
                            {/* Right Side: Stats Vertical Stack */}
                            <div className="flex-1 flex flex-col justify-center gap-3">
                                <div className="flex flex-col items-center bg-slate-900/30 rounded-sm p-2 border border-slate-800/30 hover:border-slate-700 transition-colors">
                                    <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-0.5">Created</span>
                                    <span className="text-xs font-mono font-bold text-white">{new Date(currentUser.created || Date.now()).toLocaleDateString()}</span>
                                </div>
                                <div className="flex flex-col items-center bg-slate-900/30 rounded-sm p-2 border border-slate-800/30 hover:border-slate-700 transition-colors">
                                    <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-0.5">Logins</span>
                                    <span className="text-xs font-mono font-bold text-blue-400">{currentUser.loginCount || 0}</span>
                                </div>
                                <div className="flex flex-col items-center bg-slate-900/30 rounded-sm p-2 border border-slate-800/30 hover:border-slate-700 transition-colors">
                                    <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-0.5">Last Active</span>
                                    <span className="text-xs font-mono font-bold text-white">{new Date(currentUser.lastLogin || Date.now()).toLocaleDateString()}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Account Settings */}
                    <div className="w-full sm:w-2/3 flex flex-col">
                        <div className="bg-[#0a1120] border border-slate-800 rounded-md p-3 md:p-6 shadow-xl space-y-2 md:space-y-6 h-full">
                            <h3 className="text-sm font-black text-white uppercase tracking-widest border-b border-slate-800 pb-2">Account Settings</h3>
                            
                            <form onSubmit={handleNameChange} className="space-y-2">
                                <label className="text-[10px] font-bold text-slate-500 uppercase">Change Display Name</label>
                                <div className="flex gap-2">
                                    <input value={nameForm.newName} onChange={e => setNameForm({...nameForm, newName: e.target.value})} className="flex-1 bg-[#050911] border border-slate-700 rounded-sm px-3 py-1.5 text-xs font-bold text-white outline-none focus:border-blue-500" placeholder="New Name" />
                                    <button type="submit" onMouseEnter={() => sounds.hover()} className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-1.5 rounded-sm text-[10px] font-black uppercase tracking-wide transition-all">Update</button>
                                </div>
                            </form>

                            <form onSubmit={handlePasswordChange} className="space-y-2 pt-2 border-t border-slate-800">
                                <label className="text-[10px] font-bold text-slate-500 uppercase">Change Password</label>
                                <input type="password" value={passwordForm.oldPass} onChange={e => setPasswordForm({...passwordForm, oldPass: e.target.value})} className="w-full bg-[#050911] border border-slate-700 rounded-sm px-3 py-1.5 text-xs font-bold text-white outline-none focus:border-blue-500" placeholder="Current Password" />
                                <div className="grid grid-cols-2 gap-2">
                                    <input type="password" value={passwordForm.newPass} onChange={e => setPasswordForm({...passwordForm, newPass: e.target.value})} className="w-full bg-[#050911] border border-slate-700 rounded-sm px-3 py-1.5 text-xs font-bold text-white outline-none focus:border-blue-500" placeholder="New Password" />
                                    <input type="password" value={passwordForm.confirmPass} onChange={e => setPasswordForm({...passwordForm, confirmPass: e.target.value})} className="w-full bg-[#050911] border border-slate-700 rounded-sm px-3 py-1.5 text-xs font-bold text-white outline-none focus:border-blue-500" placeholder="Confirm New" />
                                </div>
                                <button type="submit" onMouseEnter={() => sounds.hover()} className="w-full bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-sm text-[10px] font-black uppercase tracking-wide transition-all mt-1">Update Password</button>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 2: LOGS (Admin Only) */}
            {activeTab === 'logs' && userRole === 'Admin' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 h-full min-h-0">
                    <div className="bg-[#0a1120] border border-slate-800 rounded-md flex flex-col overflow-hidden shadow-xl">
                        <div className="p-2 border-b border-slate-800 bg-slate-900/50 flex flex-col gap-2">
                            <div className="flex justify-between items-center">
                                <h3 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-2"><i className="fa-solid fa-list-ul text-amber-500"></i> System Logs</h3>
                                <button onClick={fetchLogsFromCloud} onMouseEnter={() => sounds.hover()} className="text-slate-500 hover:text-white transition-colors"><i className={`fa-solid fa-sync ${logSyncStatus === 'syncing' ? 'animate-spin text-blue-400' : ''}`}></i></button>
                            </div>
                            <div className="flex gap-2 items-center flex-wrap">
                                <DatePicker 
                                    selected={logStartDate} 
                                    onChange={(date: Date | null) => setLogStartDate(date)} 
                                    className="bg-[#050911] border border-slate-700 rounded px-2 py-1 text-[10px] text-white outline-none focus:border-blue-500 w-24 cursor-pointer placeholder-slate-500"
                                    placeholderText="Start Date"
                                    dateFormat="yyyy-MM-dd"
                                    maxDate={new Date()}
                                    isClearable
                                />
                                <span className="text-slate-500 text-[10px]">-</span>
                                <DatePicker 
                                    selected={logEndDate} 
                                    onChange={(date: Date | null) => setLogEndDate(date)} 
                                    className="bg-[#050911] border border-slate-700 rounded px-2 py-1 text-[10px] text-white outline-none focus:border-blue-500 w-24 cursor-pointer placeholder-slate-500"
                                    placeholderText="End Date"
                                    dateFormat="yyyy-MM-dd"
                                    maxDate={new Date()}
                                    isClearable
                                />
                                <input 
                                    type="text" 
                                    value={logSearchTerm} 
                                    onChange={(e) => setLogSearchTerm(e.target.value)} 
                                    placeholder="Search logs..." 
                                    className="bg-[#050911] border border-slate-700 rounded px-2 py-1 text-[10px] text-white outline-none focus:border-blue-500 flex-1 min-w-[100px]"
                                />
                            </div>
                        </div>
                        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
                            {logs.filter(l => l.message.toLowerCase().includes(logSearchTerm.toLowerCase())).map(log => (
                                <div key={log.id} className="text-[10px] font-mono p-1.5 border-b border-slate-800/50 hover:bg-slate-800/30 text-slate-300">
                                    <span className="text-emerald-500 mr-2">[{new Date(log.timestamp).toLocaleString()}]</span>
                                    {log.message}
                                </div>
                            ))}
                            {logs.length === 0 && <div className="text-center text-slate-600 text-xs py-10 font-bold uppercase">No logs recorded</div>}
                        </div>
                    </div>

                    <div className="bg-[#0a1120] border border-slate-800 rounded-md flex flex-col overflow-hidden shadow-xl">
                        <div className="p-2 border-b border-slate-800 bg-slate-900/50 flex flex-col gap-2">
                            <div className="flex justify-between items-center">
                                <h3 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-2"><i className="fa-solid fa-envelope text-blue-500"></i> Messages</h3>
                                <div className="flex gap-2">
                                    <button onClick={handleDeleteAllMessages} onMouseEnter={() => sounds.hover()} className="text-[9px] font-bold text-red-500 hover:text-red-400 bg-red-900/10 px-2 py-1 rounded border border-red-500/20 transition-all">CLEAR ALL</button>
                                </div>
                            </div>
                            <div className="relative">
                                <i className="fa-solid fa-search absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 text-[10px]"></i>
                                <input 
                                    type="text" 
                                    value={messageSearchTerm} 
                                    onChange={(e) => setMessageSearchTerm(e.target.value)} 
                                    placeholder="Search name, server, alliance..." 
                                    className="w-full bg-[#050911] border border-slate-700 rounded px-2 pl-6 py-1 text-[10px] text-white outline-none focus:border-blue-500"
                                />
                            </div>
                        </div>
                        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-2">
                            {messages.filter(m => 
                                !messageSearchTerm || 
                                m.from.toLowerCase().includes(messageSearchTerm.toLowerCase()) || 
                                (m.server && m.server.toLowerCase().includes(messageSearchTerm.toLowerCase())) || 
                                (m.alliance && m.alliance.toLowerCase().includes(messageSearchTerm.toLowerCase()))
                            ).map(msg => (
                                <div key={msg.id} className="bg-slate-900/40 border border-slate-800 p-2 rounded-sm hover:border-slate-700 transition-all group relative">
                                    <button onClick={() => handleDeleteMessage(msg)} onMouseEnter={() => sounds.hover()} className="absolute top-2 right-2 text-slate-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"><i className="fa-solid fa-trash-can"></i></button>
                                    <div className="flex justify-between items-start mb-1">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-bold text-blue-400">{msg.from}</span>
                                            {msg.alliance && <span className="text-[9px] bg-slate-800 px-1.5 py-0.5 rounded text-slate-400 font-bold">{msg.alliance}</span>}
                                            {msg.server && <span className="text-[9px] bg-slate-800 px-1.5 py-0.5 rounded text-slate-400 font-bold">S-{msg.server}</span>}
                                        </div>
                                        <span className="text-[9px] text-slate-500 font-mono">{new Date(msg.timestamp).toLocaleString()}</span>
                                    </div>
                                    <div className="text-[10px] font-bold text-white mb-1 uppercase tracking-wide">{msg.subject || 'No Subject'}</div>
                                    <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                                </div>
                            ))}
                            {messages.length === 0 && <div className="text-center text-slate-600 text-xs py-10 font-bold uppercase">No messages</div>}
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 3: USERS (Admin Only) */}
            {activeTab === 'users' && userRole === 'Admin' && (
                <div className="flex flex-col gap-2 animate-fadeIn">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="bg-[#0a1120] border border-slate-800 rounded-md p-3 shadow-xl">
                        <h3 className="text-xs font-black text-white uppercase tracking-widest mb-2 border-b border-slate-800 pb-1">Add New User</h3>
                        <form onSubmit={handleAddNewUser} className="space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="text-[9px] font-bold text-slate-500 uppercase block mb-0.5">Username</label>
                                    <input value={newUser.name} onChange={e => setNewUser({...newUser, name: e.target.value})} className="w-full bg-[#050911] border border-slate-700 rounded-sm p-1.5 text-xs font-bold text-white outline-none focus:border-blue-500" required />
                                </div>
                                <div>
                                    <label className="text-[9px] font-bold text-slate-500 uppercase block mb-0.5">Password</label>
                                    <input value={newUser.pass} onChange={e => setNewUser({...newUser, pass: e.target.value})} className="w-full bg-[#050911] border border-slate-700 rounded-sm p-1.5 text-xs font-bold text-white outline-none focus:border-blue-500" required />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2 items-end">
                                <div>
                                    <label className="text-[9px] font-bold text-slate-500 uppercase block mb-0.5">Role</label>
                                    <select value={newUser.role} onChange={e => setNewUser({...newUser, role: e.target.value as UserRole})} className="w-full bg-[#050911] border border-slate-700 rounded-sm p-1.5 text-xs font-bold text-white outline-none focus:border-blue-500">
                                        <option value="Admin">Admin</option>
                                        <option value="Supervisor">Supervisor</option>
                                        <option value="Leader">Leader</option>
                                        <option value="Normal User">Normal User</option>
                                    </select>
                                </div>
                                <button type="submit" onMouseEnter={() => sounds.hover()} className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-sm text-[10px] font-black uppercase tracking-wide shadow-lg h-[34px]">Add User</button>
                            </div>
                            
                            {newUser.role === 'Leader' && (
                                <div className="grid grid-cols-2 gap-2 animate-fadeIn">
                                    <div>
                                        <label className="text-[9px] font-bold text-blue-500 uppercase block mb-0.5">Allowed Server</label>
                                        <input 
                                            value={newUser.allowedServer} 
                                            onChange={e => setNewUser({...newUser, allowedServer: e.target.value})} 
                                            className="w-full bg-[#050911] border border-blue-900/50 rounded-sm p-1.5 text-xs font-bold text-white outline-none focus:border-blue-500" 
                                            placeholder="e.g. 677"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[9px] font-bold text-blue-500 uppercase block mb-0.5">Allowed Alliance</label>
                                        <input 
                                            value={newUser.allowedAlliance} 
                                            onChange={e => setNewUser({...newUser, allowedAlliance: e.target.value})} 
                                            className="w-full bg-[#050911] border border-blue-900/50 rounded-sm p-1.5 text-xs font-bold text-white outline-none focus:border-blue-500" 
                                            placeholder="e.g. DxL"
                                            required
                                        />
                                    </div>
                                </div>
                            )}


                        </form>
                    </div>

                    <div className="col-span-1 md:col-span-2 bg-[#0a1120] border border-slate-800 rounded-md flex flex-col overflow-hidden shadow-xl">
                        <div className="p-3 border-b border-slate-800 bg-slate-900/50 flex flex-col gap-2">
                            <div className="flex justify-between items-center">
                                <h3 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-2"><i className="fa-solid fa-users text-purple-500"></i> User Database</h3>
                                <button onClick={handleRefreshUsers} onMouseEnter={() => sounds.hover()} className="text-slate-500 hover:text-white transition-colors" title="Sync Users">
                                    <i className={`fa-solid fa-sync ${userSyncStatus === 'syncing' ? 'animate-spin text-blue-400' : userSyncStatus === 'success' ? 'text-emerald-500' : ''}`}></i>
                                </button>
                            </div>
                            
                            {/* Search and Filter Bar */}
                            <div className="flex flex-row items-center gap-2 w-full">
                                <div className="flex-1 relative">
                                    <i className="fa-solid fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-xs"></i>
                                    <input 
                                        type="text" 
                                        placeholder="Search users or roles..." 
                                        value={userSearchInput}
                                        onChange={(e) => setUserSearchInput(e.target.value)}
                                        className="w-full bg-[#050911] border border-slate-700 rounded-sm pl-8 pr-3 py-2 text-xs font-bold text-white outline-none focus:border-blue-500"
                                    />
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-[9px] font-black text-slate-500 uppercase whitespace-nowrap hidden sm:inline">Active After:</span>
                                    <DatePicker 
                                        selected={userDateFilter ? new Date(userDateFilter) : null}
                                        onChange={(date: Date | null) => setUserDateFilter(date ? date.toISOString().split('T')[0] : '')}
                                        className="bg-[#050911] border border-slate-700 rounded-sm px-2 py-1.5 text-[10px] font-bold text-white outline-none focus:border-blue-500 w-32 sm:w-auto placeholder-slate-500"
                                        placeholderText="Filter Date"
                                        dateFormat="yyyy-MM-dd"
                                        isClearable
                                    />
                                </div>
                            </div>

                            {/* Bulk Actions */}
                            {selectedUserIds.length > 0 && (
                                <div className="flex items-center gap-2 bg-blue-900/20 border border-blue-500/30 p-2 rounded-sm animate-fadeIn">
                                    <span className="text-[10px] font-bold text-blue-400 uppercase">{selectedUserIds.length} Selected</span>
                                    <select 
                                        value={bulkRole} 
                                        onChange={(e) => setBulkRole(e.target.value as UserRole)}
                                        className="bg-[#050911] border border-slate-700 rounded px-2 py-1 text-[10px] font-bold text-white outline-none focus:border-blue-500"
                                    >
                                        <option value="Admin">Set to Admin</option>
                                        <option value="Supervisor">Set to Supervisor</option>
                                        <option value="Leader">Set to Leader</option>
                                        <option value="Normal User">Set to Normal User</option>
                                    </select>
                                    <button 
                                        onClick={handleBulkRoleChange}
                                        onMouseEnter={() => sounds.hover()}
                                        className="bg-blue-600 hover:bg-blue-500 text-white px-3 py-1 rounded text-[10px] font-black uppercase tracking-wide transition-all"
                                    >
                                        Apply
                                    </button>
                                </div>
                            )}
                        </div>
                        
                        <div className="flex-1 overflow-x-auto custom-scrollbar">
                            <table className="w-full text-left">
                                <thead className="bg-[#0f172a] text-[9px] font-black text-slate-500 uppercase sticky top-0">
                                    <tr>
                                        <th className="p-1.5 text-center w-8">
                                            <input 
                                                type="checkbox" 
                                                checked={selectedUserIds.length > 0 && selectedUserIds.length === filteredUsers.length}
                                                onChange={handleSelectAllUsers}
                                                className="rounded border-slate-700 bg-slate-900/50"
                                            />
                                        </th>
                                        <th className="p-1.5">Name</th>
                                        <th className="p-1.5">Role</th>
                                        <th className="p-1.5 text-center hidden md:table-cell">Server</th>
                                        <th className="p-1.5 text-center hidden md:table-cell">Alliance</th>
                                        <th className="p-1.5 hidden sm:table-cell">Created</th>
                                        <th className="p-1.5 text-center">Logins</th>
                                        <th className="p-1.5 w-24">Last Active</th>
                                        <th className="p-1.5 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/50 text-xs font-bold text-slate-300">
                                    <AnimatePresence>
                                    {filteredUsers.map(user => (
                                        <motion.tr 
                                            key={user.name} 
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, x: -20 }}
                                            className={`hover:bg-slate-800/30 ${selectedUserIds.includes(user.name) ? 'bg-blue-900/10' : ''}`}
                                        >
                                            <td className="p-1.5 text-center">
                                                <input 
                                                    type="checkbox" 
                                                    checked={selectedUserIds.includes(user.name)}
                                                    onChange={() => toggleUserSelection(user.name)}
                                                    className="rounded border-slate-700 bg-slate-900/50"
                                                />
                                            </td>
                                            <td className="p-1.5 text-white">{user.name}</td>
                                            <td className="p-1.5">
                                                <div className="flex flex-col gap-1">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase border w-fit ${getRoleBadgeColor(user.role)}`}>{user.role}</span>
                                                        {/* Mobile View for Leader Details */}
                                                        {user.role === 'Leader' && (
                                                            <div className="md:hidden flex gap-1 items-center">
                                                                <span className="text-[9px] text-blue-400 font-mono bg-blue-900/20 px-1.5 py-0.5 rounded border border-blue-500/30 whitespace-nowrap">S-{user.allowedServer || '?'}</span>
                                                                <span className="text-[9px] text-emerald-400 font-mono bg-emerald-900/20 px-1.5 py-0.5 rounded border border-emerald-500/30 whitespace-nowrap">{user.allowedAlliance || '?'}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="p-1.5 text-center hidden md:table-cell">
                                                {user.role === 'Leader' && user.allowedServer ? (
                                                    <span className="text-[10px] text-blue-400 font-mono bg-blue-900/20 px-1.5 py-0.5 rounded border border-blue-500/30">
                                                        {user.allowedServer}
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] text-slate-600">-</span>
                                                )}
                                            </td>
                                            <td className="p-1.5 text-center hidden md:table-cell">
                                                {user.role === 'Leader' && user.allowedAlliance ? (
                                                    <span className="text-[10px] text-emerald-400 font-mono bg-emerald-900/20 px-1.5 py-0.5 rounded border border-emerald-500/30">
                                                        {user.allowedAlliance}
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] text-slate-600">-</span>
                                                )}
                                            </td>
                                            <td className="p-1.5 font-mono text-[10px] text-slate-500 hidden sm:table-cell">{new Date(user.created || Date.now()).toLocaleDateString()}</td>
                                            <td className="p-1.5 text-center font-mono text-blue-400">{user.loginCount || 0}</td>
                                            <td className="p-1.5 font-mono text-[10px] text-slate-500 whitespace-normal leading-tight w-24 break-words">
                                                {user.lastLogin ? new Date(user.lastLogin).toLocaleString() : '-'}
                                            </td>
                                            <td className="p-1.5 text-right flex justify-end gap-2">
                                                <button onClick={() => setEditingUser({ name: user.name, role: user.role, allowedServer: user.allowedServer || '', allowedAlliance: user.allowedAlliance || '' })} onMouseEnter={() => sounds.hover()} className="text-blue-500 hover:text-blue-400 transition-colors" title="Edit User">
                                                    <i className="fa-solid fa-pen-to-square"></i>
                                                </button>
                                                <button onClick={() => handleDeleteUser(user.name)} onMouseEnter={() => sounds.hover()} className="text-red-500 hover:text-red-400 transition-colors" title="Delete User">
                                                    <i className="fa-solid fa-trash-can"></i>
                                                </button>
                                            </td>
                                        </motion.tr>
                                    ))}
                                    </AnimatePresence>
                                </tbody>
                            </table>
                            {filteredUsers.length === 0 && (
                                <div className="text-center text-slate-600 text-xs py-10 font-bold uppercase">No users found</div>
                            )}
                        </div>
                    </div>
                </div>
                </div>
            )}
        </div>

        {/* Edit User Modal */}
        {editingUser && (
            <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fadeIn" onClick={() => setEditingUser(null)}>
                <div className="bg-[#0a1120] border border-slate-700 rounded-md w-full max-w-sm p-6 shadow-2xl transform transition-all scale-100" onClick={e => e.stopPropagation()}>
                    <div className="flex justify-between items-center mb-4 border-b border-slate-800 pb-2">
                        <h3 className="text-lg font-black text-white uppercase tracking-widest">Edit User</h3>
                        <button onClick={() => setEditingUser(null)} onMouseEnter={() => sounds.hover()} className="text-slate-500 hover:text-white transition-colors"><i className="fa-solid fa-xmark text-lg"></i></button>
                    </div>
                    
                    <div className="space-y-4">
                        <div>
                            <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Username</label>
                            <input value={editingUser.name} disabled className="w-full bg-slate-900/50 border border-slate-800 rounded-sm p-2 text-xs font-bold text-slate-400 cursor-not-allowed" />
                        </div>
                        
                        <div>
                            <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Role</label>
                            <select value={editingUser.role} onChange={e => setEditingUser({...editingUser, role: e.target.value as UserRole})} className="w-full bg-[#050911] border border-slate-700 rounded-sm p-2 text-xs font-bold text-white outline-none focus:border-blue-500">
                                <option value="Admin">Admin</option>
                                <option value="Supervisor">Supervisor</option>
                                <option value="Leader">Leader</option>
                                <option value="Normal User">Normal User</option>
                            </select>
                        </div>

                        {editingUser.role === 'Leader' && (
                            <div className="grid grid-cols-2 gap-2 animate-fadeIn">
                                <div>
                                    <label className="text-[10px] font-bold text-blue-500 uppercase block mb-1">Allowed Server</label>
                                    <input 
                                        value={editingUser.allowedServer || ''} 
                                        onChange={e => setEditingUser({...editingUser, allowedServer: e.target.value})} 
                                        className="w-full bg-[#050911] border border-blue-900/50 rounded-sm p-2 text-xs font-bold text-white outline-none focus:border-blue-500" 
                                        placeholder="e.g. 677"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-blue-500 uppercase block mb-1">Allowed Alliance</label>
                                    <input 
                                        value={editingUser.allowedAlliance || ''} 
                                        onChange={e => setEditingUser({...editingUser, allowedAlliance: e.target.value})} 
                                        className="w-full bg-[#050911] border border-blue-900/50 rounded-sm p-2 text-xs font-bold text-white outline-none focus:border-blue-500" 
                                        placeholder="e.g. DxL"
                                    />
                                </div>
                            </div>
                        )}

                        <button onClick={handleUpdateUser} onMouseEnter={() => sounds.hover()} className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-sm text-[10px] font-black uppercase tracking-widest shadow-lg transition-all mt-2">
                            Save Changes
                        </button>
                    </div>
                </div>
            </div>
        )}

        {/* Script Viewer Modal */}
        {showScriptModal.open && (
            <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-fadeIn" onClick={() => setShowScriptModal({ ...showScriptModal, open: false })}>
                <div className="bg-[#0a1120] border border-slate-800 rounded-md w-full max-w-3xl h-[80vh] flex flex-col shadow-2xl" onClick={e => e.stopPropagation()}>
                    <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/50 rounded-t-md">
                        <h3 className="text-sm font-black text-white uppercase tracking-widest">{getScriptTitle()}</h3>
                        <button onClick={() => setShowScriptModal({ ...showScriptModal, open: false })} onMouseEnter={() => sounds.hover()} className="text-slate-500 hover:text-white transition-colors"><i className="fa-solid fa-xmark text-lg"></i></button>
                    </div>
                    <div className="flex-1 overflow-hidden relative">
                        <textarea 
                            readOnly 
                            value={getScriptTemplate()} 
                            className="w-full h-full bg-[#050911] text-slate-300 font-mono text-xs p-4 resize-none outline-none custom-scrollbar selection:bg-blue-500/30"
                        />
                        <button 
                            onClick={() => { navigator.clipboard.writeText(getScriptTemplate()); setNotification({message: "Copied to clipboard", type: 'success'}); }}
                            onMouseEnter={() => sounds.hover()}
                            className="absolute bottom-4 right-4 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-sm text-xs font-bold uppercase shadow-lg transition-all active:scale-95 flex items-center gap-2"
                        >
                            <i className="fa-solid fa-copy"></i> Copy Code
                        </button>
                    </div>
                </div>
            </div>
        )}

        {/* Password Modal Removed */}

        {/* Confirmation Modal */}
        {confirmModal && (
            <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fadeIn" onClick={() => setConfirmModal(null)}>
                <div className="bg-[#0a1120] border border-slate-800 rounded-md w-full max-w-sm p-6 shadow-2xl transform scale-100 animate-zoomIn" onClick={e => e.stopPropagation()}>
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4 border ${confirmModal.type === 'danger' ? 'bg-red-900/20 border-red-500 text-red-500' : confirmModal.type === 'warning' ? 'bg-amber-900/20 border-amber-500 text-amber-500' : 'bg-blue-900/20 border-blue-500 text-blue-500'}`}>
                        <i className={`fa-solid ${confirmModal.type === 'danger' ? 'fa-triangle-exclamation' : confirmModal.type === 'warning' ? 'fa-circle-exclamation' : 'fa-info-circle'} text-xl`}></i>
                    </div>
                    <h3 className="text-lg font-black text-white text-center uppercase tracking-tight mb-2">{confirmModal.title}</h3>
                    <p className="text-xs text-slate-400 font-bold text-center mb-6 leading-relaxed whitespace-pre-wrap">{confirmModal.message}</p>
                    <div className="grid grid-cols-2 gap-3">
                        <button onClick={() => setConfirmModal(null)} onMouseEnter={() => sounds.hover()} className="py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-sm text-xs font-black uppercase tracking-widest transition-colors">Cancel</button>
                        <button onClick={() => { confirmModal.onConfirm(); setConfirmModal(null); }} onMouseEnter={() => sounds.hover()} className={`py-3 text-white rounded-sm text-xs font-black uppercase tracking-widest shadow-lg transition-colors ${confirmModal.type === 'danger' ? 'bg-red-600 hover:bg-red-500 shadow-red-900/20' : confirmModal.type === 'warning' ? 'bg-amber-600 hover:bg-amber-500 shadow-amber-900/20' : 'bg-blue-600 hover:bg-blue-500 shadow-blue-900/20'}`}>Confirm</button>
                    </div>
                </div>
            </div>
        )}

        {/* Notifications */}
        {notification && (
            <div className={`fixed bottom-4 right-4 z-[3000] px-4 py-3 rounded-sm border shadow-2xl flex items-center gap-3 animate-slideUp ${
                notification.type === 'success' ? 'bg-emerald-900/90 border-emerald-500 text-emerald-100' : 
                notification.type === 'warning' ? 'bg-amber-900/90 border-amber-500 text-amber-100' :
                'bg-red-900/90 border-red-500 text-red-100'
            }`}>
                <i className={`fa-solid ${
                    notification.type === 'success' ? 'fa-circle-check' : 
                    notification.type === 'warning' ? 'fa-triangle-exclamation' :
                    'fa-circle-xmark'
                }`}></i>
                <span className="text-xs font-bold">{notification.message}</span>
            </div>
        )}
    </div>
  );
};

export default ControlPanelTool;