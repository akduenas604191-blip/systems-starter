#1 Site and Page
Delta Air Lines homepage (delta.com)
#2 How many requests did the page make? 
About 142
#3 How much data was transferred, and how long until it finished loading?	
About 4.3 MB. Loaded in about 3.4 seconds.
#4 How many requests went to a domain other than the site's own? Name three of those domains and guess what each does (analytics, ads, fonts, a CDN, payments).	
53 requests to 16 outside domains.
• assets.adobedtm.com: analytics
• cdn.cookielaw.org: cookie consent banner
• ct.pinterest.com: ads
#5 Filter by Fetch/XHR. Click one request that returns JSON. What URL did it call, what status code came back, and what is in the response?	
URL: delta.com/pref/geoLocationService/getClosestDeltaAirportCode
Status: 200
Response: the nearest airport to you, used to fill in the "From" box. Mine said "No Airport Found."
#6 Do something on the page (search, add to cart, filter). Which new request appeared? What method was it (GET or POST)?
I typed Spokane in the To box it generated a New request: predictivesearch-api.delta.com/getPredictiveCities/SPO
Method it used was GET. It returned a list of matching airports (GEG).
#7 Application tab: what is stored in cookies and in localStorage? (Do not copy values; just name a few keys.)	
Cookies: OptanonConsent, _fbp, mbox, _abck
localStorage: user_location, lastExternalReferrer, QM_S
#8 Based on what you saw, which work happens in the browser and which on the server?
Browser: shows the page, runs the search box and date picker.
Server: finds airports, finds your location, and handles flight prices and bookings.