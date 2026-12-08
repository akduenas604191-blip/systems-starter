One test: changing the submission deadline recalculates an items status. 
This could be broken if the submission date does not need to be changed and because of that the data is incorrect as it does not need to be changed, going over all the compliance steps.

# Lab 07 deploys
- Preview URL (PR #): https://...
- Production URL: https://systems-starter.vercel.app
- Rolled back to: systems-starter-g8hjbebkw-tony-d151.vercel.app
- Confirmed live site showed the old version, then promoted the latest deployment again.

1. I caught that at first pr's did not clash with each other so adjusted to make things not work
2. One test: changing the submission deadline recalculates an items status. 
This could be broken if the submission date does not need to be changed and because of that the data is incorrect as it does not need to be changed, going over all the compliance steps.
3. Data base rules are kept in sync be me. the policies sql file can be wrong about who can see whose data. It could get paid down when a second user, or a data base change happens and it breaks the code/policies.