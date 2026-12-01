5. The function that ran: an unnamed function that listens for submit, at public/app.js:55.
6. 
7. ┌──────────────┬──────────────────────────────────────────────────────────────────────────┐
8. │     Line     │                               What it does                               │
9. ├──────────────┼──────────────────────────────────────────────────────────────────────────┤
10. │ app.js:56    │ event.preventDefault() stops the browser's default of reloading the      │
11. │              │ page.                                                                    │
12. ├──────────────┼──────────────────────────────────────────────────────────────────────────┤
13. │ app.js:58    │ Reads the text box and removes spaces at the ends (.trim()), giving "it  │
14. │              │ is tuesday".                                                             │
15. ├──────────────┼──────────────────────────────────────────────────────────────────────────┤
16. │ app.js:59-62 │ If the text is empty, it shows an error and stops. Yours wasn't empty.   │
17. ├──────────────┼──────────────────────────────────────────────────────────────────────────┤
18. │ app.js:64-65 │ Turns off the button so it can't be clicked twice and shows "Posting…".  │
19. ├──────────────┼──────────────────────────────────────────────────────────────────────────┤
20. │ app.js:67-71 │ Sends the request with fetch, the browser's built-in way to make HTTP    │
21. │              │ requests.                                                                │
22. └──────────────┴──────────────────────────────────────────────────────────────────────────┘
23. 
24. 2. The request it sent
25. 
26. POST /messages HTTP/1.1
27. Host: localhost:3001
28. Content-Type: application/json
29. 
30. {"content":"it is tuesday"}
31. 
32. - Method POST (app.js:68) means "create something new."
33. - The header Content-Type: application/json (app.js:69) tells the server the body is JSON, a text format for data.
34. - The body (app.js:70) is made by JSON.stringify({ content }).
35. 
36. 3. Server: the route that handled it (server.js)
37. 
38. The request passes through two setup steps before it reaches the route:
39. 
40. - server.js:12: express.json() reads the JSON body and turns it into req.body = { content: "it is tuesday" }. This kind of setup step is called middleware.
41. - server.js:15: express.static only serves files from public/. No file is called /messages, so it passes the request on.
42. 
43. The route: app.post('/messages', ...) at server.js:24. A route connects a method and a path to the code that handles it.
44. 
45. ┌─────────────────┬───────────────────────────────────────────────────────────────────────┐
46. │      Line       │                             What it does                              │
47. ├─────────────────┼───────────────────────────────────────────────────────────────────────┤
48. │ server.js:25    │ Checks that content is text and trims it again. The server doesn't    │
49. │                 │ trust the browser's check.                                            │
50. ├─────────────────┼───────────────────────────────────────────────────────────────────────┤
51. │ server.js:27-29 │ If it's empty, replies 400 Bad Request. Not your case.                │
52. ├─────────────────┼───────────────────────────────────────────────────────────────────────┤
53. │ server.js:30-32 │ If it's over 280 characters (MAX_LENGTH, line 9), replies 400. Not    │
54. │                 │ your case.                                                            │
55. ├─────────────────┼───────────────────────────────────────────────────────────────────────┤
56. │ server.js:34    │ Calls addMessage(content) from db.js, which was imported at line 5.   │
57. └─────────────────┴───────────────────────────────────────────────────────────────────────┘
58. 
59. 4. Database: the SQL that ran (db.js)
60. 
61. addMessage at db.js:24-27 runs two SQL statements against the SQLite file messages.db (opened at db.js:6). Both statements were prepared ahead of time at db.js:18-19.
62. 
63. First, the insert (db.js:25 runs the statement from db.js:18):
64. INSERT INTO messages (content) VALUES (?)   -- ? = 'it is tuesday'
65. - The ? is a placeholder. The text you typed is passed in separately as plain data, so it can never be run as SQL. This blocks SQL injection, an attack where someone types SQL code into a form.
66. - The query sets only content. The database fills in the other two columns itself, following the table definition at db.js:9-15:
67.   - id becomes 5, because it's AUTOINCREMENT (it counts up automatically).
68.   - created_at becomes 2026-12-01 16:55:56 from DEFAULT CURRENT_TIMESTAMP.
69. - result.lastInsertRowid gives back the new id, 5.
70. 
71. Then, reading the row back (db.js:26 runs the statement from db.js:19):
72. SELECT id, content, created_at FROM messages WHERE id = ?   -- ? = 5
73. This fetches the saved row so the server can send back exactly what's stored, including the id and time the database chose.
74. 
75. 5. What was sent back
76. 
77. server.js:35: res.status(201).json(saved)
78. 
79. HTTP/1.1 201 Created
80. Content-Type: application/json
81. 
82. {"id":5,"content":"it is tuesday","created_at":"2026-12-01 16:55:56"}
83. 
84. 201 Created is the HTTP status code meaning "a new thing was made."
85. 
86. 6. Back in the browser
87. 
88. ┌─────────────────────┬──────────────────────────────────────────────────────────────────┐
89. │        Line         │                           What it does                           │
90. ├─────────────────────┼──────────────────────────────────────────────────────────────────┤
91. │ app.js:72           │ Reads the JSON reply.                                            │
92. ├─────────────────────┼──────────────────────────────────────────────────────────────────┤
93. │ app.js:73           │ res.ok is true for any 200-level status, so there's no error.    │
94. ├─────────────────────┼──────────────────────────────────────────────────────────────────┤
95. │ app.js:75-76        │ Clears the text box and shows "Posted!"                          │
96. ├─────────────────────┼──────────────────────────────────────────────────────────────────┤
97. │ app.js:77           │ Calls loadMessages() (app.js:44), which sends a second request:  │
98. │                     │ GET /messages.                                                   │
99. ├─────────────────────┼──────────────────────────────────────────────────────────────────┤
100. │                     │ That GET request is handled by getAllMessages() (db.js:29),      │
101. │ server.js:18-19     │ which runs SELECT id, content, created_at FROM messages ORDER BY │
102. │                     │  created_at DESC, id DESC (db.js:21) and returns 200 OK with     │
103. │                     │ every message, newest first.                                     │
104. ├─────────────────────┼──────────────────────────────────────────────────────────────────┤
105. │ app.js:48 →         │ Redraws the wall. Each message becomes a sticky note.            │
106. │ render() at         │ textContent at line 30 shows the text as plain text, so no one   │
107. │ app.js:19           │ can slip HTML onto the page. Line 34 converts the UTC time to    │
108. │                     │ your local time.                                                 │
109. ├─────────────────────┼──────────────────────────────────────────────────────────────────┤
110. │ app.js:80-83        │ finally runs whether or not something failed. It turns the       │
111. │                     │ button back on and puts the cursor back in the text box.         │
112. └─────────────────────┴──────────────────────────────────────────────────────────────────┘
113. 
114. Posting a message actually makes two round trips to the server: a POST to save it, then a GET to reload the whole wall. The server's reply to the POST already contains the new message, but the front end doesn't use it to update the page.
