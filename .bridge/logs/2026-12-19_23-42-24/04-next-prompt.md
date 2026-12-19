<execution_report run_id="2026-12-19_23-42-24" repo_name="scroll-novel-learn" repo_id="ec7cfdd4">
  <applied_files>
    (none)
  </applied_files>

  <requested_files>
    <file path="components/PlanStudio.tsx" lines="1685" range="1001-1400">
1001|                   </div>
1002|                 )}
1003| 
1004|                 <button
1005|                   type="submit"
1006|                   className="w-full py-3 px-4 rounded-xl font-bold text-sm text-white cursor-pointer"
1007|                   style={{
1008|                     backgroundColor: "var(--accent-curiosity)",
1009|                     fontFamily: "var(--font-heading), sans-serif",
1010|                   }}
1011|                 >
1012|                   Build Prerequisite DAG &rarr;
1013|                 </button>
1014|               </form>
1015|             </div>
1016|           </div>
1017|         )}
1018|       </div>
1019|     );
1020|   }
1021| 
1022|   return (
1023|     <div className="space-y-4">
1024|       <div className="flex flex-col gap-3">
1025|         <div className="flex items-start justify-between gap-3">
1026|           <div className="space-y-1 min-w-0">
1027|             <button
1028|               type="button"
1029|               onClick={() => {
1030|                 setActivePathId(null);
1031|                 setOpenMenuNodeId(null);
1032|               }}
1033|               className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
1034|               style={{
1035|                 color: "var(--text-muted)",
1036|                 fontFamily: "var(--font-heading), sans-serif",
1037|               }}
1038|             >
1039|               <ArrowLeft className="w-3.5 h-3.5" />
1040|               All Paths
1041|             </button>
1042|             <h1
1043|               className="text-xl font-extrabold tracking-tight leading-snug"
1044|               style={{ fontFamily: "var(--font-heading), sans-serif" }}
1045|             >
1046|               {activePath.title}
1047|             </h1>
1048|             {activePath.calibratedPersona && (
1049|               <p
1050|                 className="text-xs font-semibold mb-0"
1051|                 style={{ color: "var(--accent-curiosity)" }}
1052|               >
1053|                 {activePath.calibratedPersona}
1054|               </p>
1055|             )}
1056|           </div>
1057| 
1058|           <div
1059|             className="inline-flex p-1 rounded-xl border shrink-0"
1060|             style={{
1061|               backgroundColor: "var(--bg-card)",
1062|               borderColor: "var(--border-subtle)",
1063|               fontFamily: "var(--font-heading), sans-serif",
1064|             }}
1065|           >
1066|             <button
1067|               type="button"
1068|               onClick={() => setViewMode("index")}
1069|               className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer"
1070|               style={{
1071|                 backgroundColor:
1072|                   viewMode === "index" ? "var(--bg-canvas)" : "transparent",
1073|                 color:
1074|                   viewMode === "index"
1075|                     ? "var(--accent-curiosity)"
1076|                     : "var(--text-muted)",
1077|               }}
1078|             >
1079|               <ListTree className="w-3.5 h-3.5" />
1080|               Index
1081|             </button>
1082|             <button
1083|               type="button"
1084|               onClick={() => setViewMode("dag")}
1085|               className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer"
1086|               style={{
1087|                 backgroundColor:
1088|                   viewMode === "dag" ? "var(--bg-canvas)" : "transparent",
1089|                 color:
1090|                   viewMode === "dag"
1091|                     ? "var(--accent-curiosity)"
1092|                     : "var(--text-muted)",
1093|               }}
1094|             >
1095|               <Network className="w-3.5 h-3.5" />
1096|               DAG
1097|             </button>
1098|           </div>
1099|         </div>
1100| 
1101|         <div className="flex flex-wrap items-center gap-2">
1102|           {recentLikes.length > 0 && (
1103|             <label
1104|               className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer select-none"
1105|               style={{
1106|                 backgroundColor: includeLikedTaste
1107|                   ? "rgba(245, 158, 11, 0.12)"
1108|                   : "var(--bg-card)",
1109|                 borderColor: includeLikedTaste
1110|                   ? "#F59E0B"
1111|                   : "var(--border-subtle)",
1112|                 color: includeLikedTaste ? "#F59E0B" : "var(--text-muted)",
1113|                 fontFamily: "var(--font-heading), sans-serif",
1114|               }}
1115|             >
1116|               <input
1117|                 type="checkbox"
1118|                 checked={includeLikedTaste}
1119|                 onChange={(e) => setIncludeLikedTaste(e.target.checked)}
1120|                 className="accent-[#F59E0B]"
1121|               />
1122|               <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
1123|               Attach {recentLikes.length} Like
1124|               {recentLikes.length > 1 ? "s" : ""}
1125|             </label>
1126|           )}
1127| 
1128|           <button
1129|             type="button"
1130|             disabled={nextBatchNodes.length === 0}
1131|             onClick={() => void handleCopyNextBatchPrompt()}
1132|             className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-55 cursor-pointer disabled:cursor-not-allowed"
1133|             style={{
1134|               backgroundColor: "var(--bg-card)",
1135|               borderColor:
1136|                 nextBatchNodes.length > 0
1137|                   ? "var(--accent-curiosity)"
1138|                   : "var(--accent-mastery)",
1139|               color:
1140|                 nextBatchNodes.length > 0
1141|                   ? "var(--accent-curiosity)"
1142|                   : "var(--accent-mastery)",
1143|               fontFamily: "var(--font-heading), sans-serif",
1144|             }}
1145|           >
1146|             {stage2Copied ? (
1147|               <>
1148|                 <Check className="w-3.5 h-3.5" />
1149|                 Prompt Copied!
1150|               </>
1151|             ) : nextBatchNodes.length > 0 ? (
1152|               <>
1153|                 <Copy className="w-3.5 h-3.5" />
1154|                 Copy Next {nextBatchNodes.length} Prompt (
1155|                 {nextBatchNodes.map((n) => n.nodeKey).join(", ")})
1156|               </>
1157|             ) : (
1158|               <>
1159|                 <Check className="w-3.5 h-3.5" />
1160|                 All Modules Hydrated
1161|               </>
1162|             )}
1163|           </button>
1164| 
1165|           <button
1166|             type="button"
1167|             onClick={() => {
1168|               setStage2Message(null);
1169|               setPasteDrawerOpen(true);
1170|             }}
1171|             className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
1172|             style={{
1173|               backgroundColor: "var(--accent-curiosity)",
1174|               fontFamily: "var(--font-heading), sans-serif",
1175|             }}
1176|           >
1177|             <FilePlus2 className="w-3.5 h-3.5" />
1178|             Paste Modules
1179|           </button>
1180|         </div>
1181|       </div>
1182| 
1183|       {actionToast && (
1184|         <div
1185|           role="status"
1186|           className="px-3.5 py-2 rounded-xl border text-xs font-bold text-center"
1187|           style={{
1188|             backgroundColor: "var(--bg-card)",
1189|             borderColor: "var(--accent-mastery)",
1190|             color: "var(--accent-mastery)",
1191|             fontFamily: "var(--font-heading), sans-serif",
1192|           }}
1193|         >
1194|           {actionToast}
1195|         </div>
1196|       )}
1197| 
1198|       {viewMode === "index" ? (
1199|         <div className="space-y-3">
1200|           <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
1201|             {(
1202|               [
1203|                 { id: "all", label: `All (${indexCounts.all})` },
1204|                 { id: "ready", label: `Ready to Read (${indexCounts.ready})` },
1205|                 {
1206|                   id: "needs_prompt",
1207|                   label: `Needs Prompt (${indexCounts.needs_prompt})`,
1208|                 },
1209|                 { id: "done", label: `Done (${indexCounts.done})` },
1210|                 {
1211|                   id: "locked",
1212|                   label: `Hydrated Locked (${indexCounts.locked})`,
1213|                 },
1214|               ] as const
1215|             ).map((pill) => {
1216|               const active = indexFilter === pill.id;
1217|               return (
1218|                 <button
1219|                   key={pill.id}
1220|                   type="button"
1221|                   onClick={() => setIndexFilter(pill.id)}
1222|                   className="px-3 py-1.5 rounded-xl border text-xs font-extrabold whitespace-nowrap cursor-pointer shrink-0"
1223|                   style={{
1224|                     backgroundColor: active
1225|                       ? "var(--accent-curiosity)"
1226|                       : "var(--bg-card)",
1227|                     borderColor: active
1228|                       ? "var(--accent-curiosity)"
1229|                       : "var(--border-subtle)",
1230|                     color: active ? "#FFFFFF" : "var(--text-muted)",
1231|                     fontFamily: "var(--font-heading), sans-serif",
1232|                   }}
1233|                 >
1234|                   {pill.label}
1235|                 </button>
1236|               );
1237|             })}
1238|           </div>
1239| 
1240|           {filteredIndexNodes.length === 0 ? (
1241|             <div
1242|               className="rounded-2xl border p-6 text-center text-xs font-bold"
1243|               style={{
1244|                 backgroundColor: "var(--bg-card)",
1245|                 borderColor: "var(--border-subtle)",
1246|                 color: "var(--text-muted)",
1247|               }}
1248|             >
1249|               No episodes match this filter right now.
1250|             </div>
1251|           ) : (
1252|             <div className="space-y-2.5">
1253|               {filteredIndexNodes.map((node) => {
1254|                 const badge = getNodeBadge(node);
1255|                 const ep = episodeByNodeId.get(node.id);
1256|                 const isExpanded = expandedNodeId === node.id;
1257|                 const isMenuOpen = openMenuNodeId === node.id;
1258|                 const canMarkUnread =
1259|                   node.status === "completed" ||
1260|                   node.status === "skipped" ||
1261|                   node.status === "in_progress";
1262| 
1263|                 return (
1264|                   <div
1265|                     key={node.id}
1266|                     className="rounded-2xl border p-4 space-y-3 relative"
1267|                     style={{
1268|                       backgroundColor: "var(--bg-card)",
1269|                       borderColor: badge.dashed
1270|                         ? "var(--accent-curiosity)"
1271|                         : "var(--border-subtle)",
1272|                       borderStyle: badge.dashed ? "dashed" : "solid",
1273|                     }}
1274|                   >
1275|                     <div className="flex items-start justify-between gap-2">
1276|                       <button
1277|                         type="button"
1278|                         onClick={() =>
1279|                           setExpandedNodeId((prev) =>
1280|                             prev === node.id ? null : node.id
1281|                           )
1282|                         }
1283|                         className="flex-1 text-left space-y-1 min-w-0 cursor-pointer"
1284|                       >
1285|                         <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider">
1286|                           <span
1287|                             style={{
1288|                               color: "var(--text-muted)",
1289|                               fontFamily: "var(--font-heading), sans-serif",
1290|                             }}
1291|                           >
1292|                             {node.nodeKey}
1293|                           </span>
1294|                           <span
1295|                             className="px-2 py-0.5 rounded-md border"
1296|                             style={{
1297|                               backgroundColor: "var(--bg-canvas)",
1298|                               borderColor: "var(--border-subtle)",
1299|                               color: badge.color,
1300|                               fontFamily: "var(--font-heading), sans-serif",
1301|                             }}
1302|                           >
1303|                             {badge.label}
1304|                           </span>
1305|                           {ep && (
1306|                             <span style={{ color: "var(--text-muted)" }}>
1307|                               {ep.wordCount}w · {ep.questions?.length ?? 0}Q
1308|                             </span>
1309|                           )}
1310|                         </div>
1311| 
1312|                         <div
1313|                           className="text-sm sm:text-base font-extrabold leading-snug"
1314|                           style={{
1315|                             fontFamily: "var(--font-heading), sans-serif",
1316|                           }}
1317|                         >
1318|                           {node.microTitle}
1319|                         </div>
1320|                       </button>
1321| 
1322|                       <div className="relative shrink-0">
1323|                         <button
1324|                           type="button"
1325|                           aria-label={`Actions for ${node.nodeKey}`}
1326|                           onClick={() =>
1327|                             setOpenMenuNodeId((prev) =>
1328|                               prev === node.id ? null : node.id
1329|                             )
1330|                           }
1331|                           className="p-2 rounded-xl border cursor-pointer"
1332|                           style={{
1333|                             backgroundColor: "var(--bg-canvas)",
1334|                             borderColor: "var(--border-subtle)",
1335|                           }}
1336|                         >
1337|                           <MoreHorizontal className="w-4 h-4" />
1338|                         </button>
1339| 
1340|                         {isMenuOpen && (
1341|                           <div
1342|                             className="absolute right-0 mt-1.5 w-56 rounded-2xl border p-1.5 shadow-xl z-40 space-y-1"
1343|                             style={{
1344|                               backgroundColor: "var(--bg-canvas)",
1345|                               borderColor: "var(--border-subtle)",
1346|                               fontFamily: "var(--font-heading), sans-serif",
1347|                             }}
1348|                           >
1349|                             <button
1350|                               type="button"
1351|                               onClick={() =>
1352|                                 void handleCopySingleNodePrompt(node)
1353|                               }
1354|                               className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
1355|                               style={{ backgroundColor: "var(--bg-card)" }}
1356|                             >
1357|                               <Copy className="w-3.5 h-3.5" />
1358|                               Copy Prompt ({node.nodeKey})
1359|                             </button>
1360| 
1361|                             {canMarkUnread && (
1362|                               <button
1363|                                 type="button"
1364|                                 onClick={() => void handleMarkUnread(node)}
1365|                                 className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
1366|                                 style={{
1367|                                   backgroundColor: "var(--bg-card)",
1368|                                   color: "#F59E0B",
1369|                                 }}
1370|                               >
1371|                                 <BookMarked className="w-3.5 h-3.5" />
1372|                                 Mark Unread (Reappear)
1373|                               </button>
1374|                             )}
1375| 
1376|                             {node.status !== "completed" &&
1377|                               node.status !== "skipped" && (
1378|                                 <button
1379|                                   type="button"
1380|                                   onClick={() =>
1381|                                     void handleMarkKnownOrSkip(node)
1382|                                   }
1383|                                   className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
1384|                                   style={{
1385|                                     backgroundColor: "var(--bg-card)",
1386|                                     color: "var(--accent-mastery)",
1387|                                   }}
1388|                                 >
1389|                                   <FastForward className="w-3.5 h-3.5" />
1390|                                   Mark Known / Skip
1391|                                 </button>
1392|                               )}
1393| 
1394|                             {node.hasContent && (
1395|                               <button
1396|                                 type="button"
1397|                                 onClick={() => void handleClearAndRepaste(node)}
1398|                                 className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
1399|                                 style={{
1400|                                   backgroundColor: "var(--bg-card)",
    </file>

    <file path="components/PlanStudio.tsx" lines="1685" range="1401-1685">
1401|                                   color: "var(--accent-curiosity)",
1402|                                 }}
1403|                               >
1404|                                 <RotateCcw className="w-3.5 h-3.5" />
1405|                                 Clear &amp; Re-Paste
1406|                               </button>
1407|                             )}
1408|                           </div>
1409|                         )}
1410|                       </div>
1411|                     </div>
1412| 
1413|                     {isExpanded && (
1414|                       <div
1415|                         className="pt-3 border-t space-y-2 text-xs"
1416|                         style={{ borderColor: "var(--border-subtle)" }}
1417|                       >
1418|                         <p
1419|                           className="leading-relaxed mb-0"
1420|                           style={{ color: "var(--text-muted)" }}
1421|                         >
1422|                           {node.coreConcept}
1423|                         </p>
1424|                         <div
1425|                           className="p-2.5 rounded-xl border font-semibold"
1426|                           style={{
1427|                             backgroundColor: "var(--bg-canvas)",
1428|                             borderColor: "var(--border-subtle)",
1429|                           }}
1430|                         >
1431|                           {node.intrigueQuestion}
1432|                         </div>
1433|                         <div style={{ color: "var(--text-muted)" }}>
1434|                           <strong>Prerequisites:</strong>{" "}
1435|                           {node.prerequisites.length > 0
1436|                             ? node.prerequisites.join(", ")
1437|                             : "None (Root)"}
1438|                         </div>
1439|                       </div>
1440|                     )}
1441|                   </div>
1442|                 );
1443|               })}
1444|             </div>
1445|           )}
1446|         </div>
1447|       ) : (
1448|         <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
1449|           <DagGraphCanvas
1450|             nodes={activePathNodes}
1451|             selectedNodeId={selectedNode?.id ?? null}
1452|             onSelectNode={(id) => setSelectedNodeId(id)}
1453|           />
1454| 
1455|           {selectedNode && (
1456|             <aside
1457|               className="rounded-2xl border p-5 flex flex-col justify-between gap-4"
1458|               style={{
1459|                 backgroundColor: "var(--bg-card)",
1460|                 borderColor: "var(--border-subtle)",
1461|               }}
1462|             >
1463|               <div className="space-y-3">
1464|                 <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider">
1465|                   <span style={{ color: "var(--text-muted)" }}>
1466|                     {selectedNode.nodeKey}
1467|                   </span>
1468|                   <span style={{ color: getNodeBadge(selectedNode).color }}>
1469|                     {getNodeBadge(selectedNode).label}
1470|                     {selectedEpisode ? ` · ${selectedEpisode.wordCount}w` : ""}
1471|                   </span>
1472|                 </div>
1473| 
1474|                 <h2
1475|                   className="text-base font-extrabold leading-snug"
1476|                   style={{ fontFamily: "var(--font-heading), sans-serif" }}
1477|                 >
1478|                   {selectedNode.microTitle}
1479|                 </h2>
1480| 
1481|                 <p
1482|                   className="text-xs leading-relaxed"
1483|                   style={{ color: "var(--text-muted)" }}
1484|                 >
1485|                   {selectedNode.coreConcept}
1486|                 </p>
1487| 
1488|                 <div
1489|                   className="p-3 rounded-xl border text-xs"
1490|                   style={{
1491|                     backgroundColor: "var(--bg-canvas)",
1492|                     borderColor: "var(--border-subtle)",
1493|                   }}
1494|                 >
1495|                   <div
1496|                     className="font-bold uppercase tracking-wider mb-1 text-[10px]"
1497|                     style={{ color: "var(--accent-curiosity)" }}
1498|                   >
1499|                     Curiosity Question
1500|                   </div>
1501|                   <div className="font-semibold">
1502|                     {selectedNode.intrigueQuestion}
1503|                   </div>
1504|                 </div>
1505|               </div>
1506| 
1507|               <div
1508|                 className="space-y-2 pt-3 border-t"
1509|                 style={{ borderColor: "var(--border-subtle)" }}
1510|               >
1511|                 <button
1512|                   type="button"
1513|                   onClick={() => void handleCopySingleNodePrompt(selectedNode)}
1514|                   className="w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
1515|                   style={{
1516|                     backgroundColor: "var(--bg-canvas)",
1517|                     borderColor: "var(--border-subtle)",
1518|                     fontFamily: "var(--font-heading), sans-serif",
1519|                   }}
1520|                 >
1521|                   {singleNodeCopied ? (
1522|                     <>
1523|                       <Check className="w-3.5 h-3.5" />
1524|                       Copied Node Prompt
1525|                     </>
1526|                   ) : (
1527|                     <>
1528|                       <Copy className="w-3.5 h-3.5" />
1529|                       Copy Prompt for {selectedNode.nodeKey} Only
1530|                     </>
1531|                   )}
1532|                 </button>
1533| 
1534|                 {(selectedNode.status === "completed" ||
1535|                   selectedNode.status === "skipped" ||
1536|                   selectedNode.status === "in_progress") && (
1537|                   <button
1538|                     type="button"
1539|                     onClick={() => void handleMarkUnread(selectedNode)}
1540|                     className="w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
1541|                     style={{
1542|                       backgroundColor: "var(--bg-canvas)",
1543|                       borderColor: "#F59E0B",
1544|                       color: "#F59E0B",
1545|                       fontFamily: "var(--font-heading), sans-serif",
1546|                     }}
1547|                   >
1548|                     <BookMarked className="w-3.5 h-3.5" />
1549|                     Mark Unread (Reappear in Home &amp; Feed)
1550|                   </button>
1551|                 )}
1552| 
1553|                 {selectedNode.status !== "completed" &&
1554|                   selectedNode.status !== "skipped" && (
1555|                     <button
1556|                       type="button"
1557|                       onClick={() => void handleMarkKnownOrSkip(selectedNode)}
1558|                       className="w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
1559|                       style={{
1560|                         backgroundColor: "var(--bg-canvas)",
1561|                         borderColor: "var(--accent-mastery)",
1562|                         color: "var(--accent-mastery)",
1563|                         fontFamily: "var(--font-heading), sans-serif",
1564|                       }}
1565|                     >
1566|                       <FastForward className="w-3.5 h-3.5" />
1567|                       Mark Known / Skip (Unlock Children)
1568|                     </button>
1569|                   )}
1570| 
1571|                 {selectedNode.hasContent && (
1572|                   <button
1573|                     type="button"
1574|                     onClick={() => void handleClearAndRepaste(selectedNode)}
1575|                     className="w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
1576|                     style={{
1577|                       backgroundColor: "var(--bg-canvas)",
1578|                       borderColor: "var(--border-subtle)",
1579|                       color: "var(--accent-curiosity)",
1580|                       fontFamily: "var(--font-heading), sans-serif",
1581|                     }}
1582|                   >
1583|                     <RotateCcw className="w-3.5 h-3.5" />
1584|                     Clear &amp; Re-Paste Module
1585|                   </button>
1586|                 )}
1587|               </div>
1588|             </aside>
1589|           )}
1590|         </div>
1591|       )}
1592| 
1593|       {pasteDrawerOpen && (
1594|         <div
1595|           onClick={() => setPasteDrawerOpen(false)}
1596|           role="presentation"
1597|           className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4 cursor-pointer"
1598|         >
1599|           <div
1600|             role="dialog"
1601|             aria-modal="true"
1602|             aria-label="Paste Stage 2 Visual + Prose Modules"
1603|             onClick={(e) => e.stopPropagation()}
1604|             className="w-full max-w-2xl rounded-t-3xl sm:rounded-3xl border p-6 shadow-xl max-h-[90dvh] overflow-y-auto cursor-default space-y-4"
1605|             style={{
1606|               backgroundColor: "var(--bg-canvas)",
1607|               borderColor: "var(--border-subtle)",
1608|             }}
1609|           >
1610|             <div className="flex items-center justify-between">
1611|               <div>
1612|                 <h2
1613|                   className="text-lg font-extrabold"
1614|                   style={{ fontFamily: "var(--font-heading), sans-serif" }}
1615|                 >
1616|                   Paste Visual + Deep-Dive Batch (Stage 2)
1617|                 </h2>
1618|                 <p className="text-xs" style={{ color: "var(--text-muted)" }}>
1619|                   Accepts `===NODE: key===` blocks with inline `:::visual`
1620|                   diagrams and dynamic questions.
1621|                 </p>
1622|               </div>
1623|               <button
1624|                 type="button"
1625|                 onClick={() => setPasteDrawerOpen(false)}
1626|                 className="p-2 rounded-full border cursor-pointer"
1627|                 style={{
1628|                   backgroundColor: "var(--bg-card)",
1629|                   borderColor: "var(--border-subtle)",
1630|                 }}
1631|               >
1632|                 <X className="w-4 h-4" />
1633|               </button>
1634|             </div>
1635| 
1636|             <form onSubmit={handlePasteStage2Batch} className="space-y-4">
1637|               <textarea
1638|                 rows={10}
1639|                 required
1640|                 value={stage2RawInput}
1641|                 onChange={(e) => setStage2RawInput(e.target.value)}
1642|                 placeholder="===NODE: ep_01===&#10;---GK---&#10;---BODY---&#10;Opening setup...&#10;:::visual&#10;{&quot;type&quot;:&quot;architecture_flow&quot;,...}&#10;:::&#10;### Sub-Heading..."
1643|                 className="w-full p-3.5 rounded-xl border text-xs font-mono outline-none"
1644|                 style={{
1645|                   backgroundColor: "var(--bg-card)",
1646|                   borderColor: "var(--border-subtle)",
1647|                 }}
1648|               />
1649| 
1650|               {stage2Message && (
1651|                 <div
1652|                   role="alert"
1653|                   className="p-3 rounded-xl border text-xs font-bold"
1654|                   style={{
1655|                     borderColor:
1656|                       stage2Message.type === "error"
1657|                         ? "var(--accent-curiosity)"
1658|                         : "var(--accent-mastery)",
1659|                     color:
1660|                       stage2Message.type === "error"
1661|                         ? "var(--accent-curiosity)"
1662|                         : "var(--accent-mastery)",
1663|                   }}
1664|                 >
1665|                   {stage2Message.text}
1666|                 </div>
1667|               )}
1668| 
1669|               <button
1670|                 type="submit"
1671|                 className="w-full py-3 px-4 rounded-xl font-bold text-sm text-white cursor-pointer"
1672|                 style={{
1673|                   backgroundColor: "var(--accent-curiosity)",
1674|                   fontFamily: "var(--font-heading), sans-serif",
1675|                 }}
1676|               >
1677|                 Parse &amp; Hydrate Modules
1678|               </button>
1679|             </form>
1680|           </div>
1681|         </div>
1682|       )}
1683|     </div>
1684|   );
1685| }
    </file>
  </requested_files>
</execution_report>
