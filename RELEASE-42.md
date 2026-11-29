# DOTv42 · Billable handling trial (not for production)

- Player manual, forklift and staffed automation capacity now use 6, 11 and 15 billable movements per roster hour respectively. A receipt or despatch is counted once. These are planning rates that allow for internal work, not rates for individual forklift tasks.
- The model retains 165 roster hours, so it does not also apply the separate 120-hour proposal. One operator corresponds to 990 manual / 1,815 forklift / 2,475 automated monthly moves before other limits.
- Dock capacity (30 per door per hour), wages, forklift lease charges, contracts, rival economics and existing save identity are unchanged. Staff and truck changes still have a one-month lead.
- At 8,500 steady moves, five Midlands forklift operators on one shift can do the work (9,075 capacity). Three can do 5,445. Compared to the old rates with three operatives and three trucks, full service now costs an extra £6,300 per month in this setup.
- Production gate: historical scripted trading plans and one scenario win test fail at the new rates. The capacity change is staged for review, not cleared to replace the live build. Audit the starter and challenge economics before deployment; do not reinterpret those failures as maths-test failures.
