/**
 * legal page scripts
 * @package Innopeptide
 */

function switchLegal(n,trigger){document.querySelectorAll('#legalTabBar .legal-tab').forEach((t,i)=>t.classList.toggle('on',i===n));document.querySelectorAll('#legalPanels .legal-panel').forEach((p,i)=>p.classList.toggle('on',i===n));if(trigger)trigger.scrollIntoView({behavior:'smooth',block:'start'})}

