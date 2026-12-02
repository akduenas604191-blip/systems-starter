1. What did normalization change in your design, and what problem would it have caused later?
- Follow ups became their own table, Employees became their own table, Department moved to the emplpoyee
- It solved: Copies that disagreed, Questions that couldn't be answered just by looking at the app, and messy data
2. What could user B see with RLS off? Why does hiding a button in the interface not protect data?
B could see the result from B, not from A. Hiding the button doen't protect the data, anyone can open network tools and find it so all it does is simply hide it from someone who doesn't know where to check.
3. Which file holds your secret keys, and how do you know it is not on GitHub? (Check github.com.) sadfla;sldkfj;sadlkf
app/.env.local 
