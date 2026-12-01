-- Lab 06: Asking the database a question
-- Expense Deadline Tracker, Supabase project <your-project>-dev
-- Results below each query were run on 2026-12-01 against the seed data.
-- (Dates are relative to the day the seed was loaded.)


-- 1. Every row in the main table, newest first
-- Question: What open and submitted expense items do I have, newest charge first?
select merchant, amount, charge_date, type, submitted_on
from expense_items
order by charge_date desc;

-- Result:
-- merchant         | amount | charge_date | type          | submitted_on
-- -----------------+--------+-------------+---------------+-------------
-- Panera Bread     |  74.80 | 2026-11-19  | card          |
-- Amazon Business  | 129.99 | 2026-11-11  | card          | 2026-11-28
-- Staples          |  58.23 | 2026-10-27  | reimbursement |
-- Delta Air Lines  | 412.60 | 2026-10-18  | card          |
-- Marriott Seattle | 389.15 | 2026-10-18  | card          |
-- Uber             |  36.45 | 2026-10-12  | reimbursement |


-- 2. Rows that match a filter (WHERE)
-- Question: Which reimbursements are still open? These are employees' own
-- money they haven't been paid back for yet (Interviews 1 and 2).
select merchant, amount, charge_date
from expense_items
where type = 'reimbursement'
  and submitted_on is null
order by charge_date;

-- Result:
-- merchant | amount | charge_date
-- ---------+--------+------------
-- Uber     |  36.45 | 2026-10-12
-- Staples  |  58.23 | 2026-10-27


-- 3. A join across two tables
-- Question: Who owes each open item, and what department are they in?
select e.employee_code, e.department, i.merchant, i.amount, i.charge_date
from expense_items i
join employees e on e.id = i.employee_id
where i.submitted_on is null
order by e.employee_code, i.charge_date;

-- Result:
-- employee_code | department      | merchant         | amount | charge_date
-- --------------+-----------------+------------------+--------+------------
-- E-1042        | Donor Relations | Delta Air Lines  | 412.60 | 2026-10-18
-- E-1042        | Donor Relations | Marriott Seattle | 389.15 | 2026-10-18
-- E-2177        | Operations      | Staples          |  58.23 | 2026-10-27
-- E-3305        | Operations      | Uber             |  36.45 | 2026-10-12
-- MJ            | Marketing       | Panera Bread     |  74.80 | 2026-11-19


-- 4. A count or sum grouped by something (GROUP BY)
-- Question: How many open items and how much money does each employee owe?
select e.employee_code,
       count(*)      as open_items,
       sum(i.amount) as total_owed
from expense_items i
join employees e on e.id = i.employee_id
where i.submitted_on is null
group by e.employee_code
order by total_owed desc;

-- Result:
-- employee_code | open_items | total_owed
-- --------------+------------+-----------
-- E-1042        |          2 |     801.75
-- MJ            |          1 |      74.80
-- E-2177        |          1 |      58.23
-- E-3305        |          1 |      36.45


-- 5. A question my real user asked in an interview
-- Question: "Who do I chase first?" Which open items are closest to
-- auto-approval, and when did I last contact that employee?
-- (Interview 1: individual, repeated follow-ups; Interview 3: be told
-- "before expenses reach automatic approval")
select e.employee_code,
       e.department,
       i.merchant,
       i.amount,
       s.auto_approve_days - (current_date - i.charge_date) as days_left,
       (select max(f.contacted_at)::date
          from follow_ups f
         where f.employee_id = e.id) as last_contacted
from expense_items i
join employees e on e.id = i.employee_id
join settings s  on s.user_id = i.user_id
where i.submitted_on is null
order by days_left;

-- Result:
-- employee_code | department      | merchant         | amount | days_left | last_contacted
-- --------------+-----------------+------------------+--------+-----------+---------------
-- E-3305        | Operations      | Uber             |  36.45 |        -5 | 2026-11-26
-- E-1042        | Donor Relations | Delta Air Lines  | 412.60 |         1 | 2026-11-30
-- E-1042        | Donor Relations | Marriott Seattle | 389.15 |         1 | 2026-11-30
-- E-2177        | Operations      | Staples          |  58.23 |        10 | 2026-11-30
-- MJ            | Marketing       | Panera Bread     |  74.80 |        33 |
--
-- Reading it: the Uber item is already past auto-approval (-5 days).
-- E-1042 is next with $801.75 auto-approving tomorrow. MJ has never been contacted.
