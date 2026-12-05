from __future__ import annotations

from pathlib import Path
import pymupdf


SAMPLE_DIR = Path(__file__).resolve().parent.parent / "data" / "sample_policies"


POLICIES: dict[str, list[tuple[str, list[str]]]] = {
    "leave_policy.pdf": [
        (
            "Annual Leave & Time-Off Policy — Page 1",
            [
                "1. Purpose and Scope",
                "This Annual Leave and Time-Off Policy applies to all full-time employees at the company. It outlines annual leave allowances, sick leave, casual leave, parental leave, and approval procedures.",
                "",
                "2. Annual Earned Leave Allowance",
                "Full-time employees are entitled to 18 days of Paid Earned Leave per calendar year, accrued monthly at 1.5 days per completed month of service.",
                "Up to 10 unused Earned Leave days may be carried forward into the next calendar year. Any balance above 10 days lapses on December 31 unless approved by HR for special business reasons.",
                "",
                "3. Casual Leave and Sick Leave",
                "Employees receive 6 days of Casual Leave per year for personal errands or urgent short-notice needs. Casual Leave cannot be carried forward.",
                "Employees also receive 8 days of Paid Sick Leave per calendar year. A medical certificate from a registered physician is required if Sick Leave exceeds 2 consecutive working days.",
            ],
        ),
        (
            "Annual Leave & Time-Off Policy — Page 2",
            [
                "4. Parental and Bereavement Leave",
                "Primary caregivers are eligible for 26 weeks of paid Maternity Leave in accordance with statutory guidelines, provided they have completed at least 80 working days in the prior 12 months.",
                "Secondary caregivers are eligible for 10 working days of paid Paternity Leave, which can be availed within 6 months of childbirth or adoption.",
                "Employees are granted 5 working days of paid Bereavement Leave in the event of the loss of an immediate family member.",
                "",
                "5. Leave Application Procedure",
                "Planned Earned Leave of 3 or more days must be submitted in the HR portal at least 7 working days in advance for manager approval.",
                "Emergency Sick or Casual Leave should be reported to the reporting manager before 10:00 AM on the day of absence and logged in the HR portal within 24 hours of return.",
            ],
        ),
    ],
    "attendance_and_wfh_policy.pdf": [
        (
            "Attendance & Work-From-Home Policy — Page 1",
            [
                "1. Standard Working Hours and Attendance",
                "The standard workweek is Monday through Friday, 40 hours per week (8 hours per day excluding lunch break).",
                "Core collaboration hours are 10:30 AM to 4:30 PM local time. Employees may choose flexible start times between 8:30 AM and 10:30 AM, completing 8.5 hours on-site or logged in (including a 30-minute lunch break).",
                "Employees working from the office must tap their RFID employee badge at the main reception turnstile for daily attendance tracking.",
                "",
                "2. Late Arrival and Grace Period",
                "A grace period of 15 minutes is permitted for morning check-in. More than 3 unapproved late arrivals beyond 10:45 AM in a calendar month may require a check-in review with the reporting manager.",
            ],
        ),
        (
            "Attendance & Work-From-Home Policy — Page 2",
            [
                "3. Hybrid Work and Work-From-Home (WFH) Rules",
                "Full-time employees in eligible roles follow a hybrid work schedule: 3 days in-office (Tuesday, Wednesday, Thursday) and up to 2 days Work-From-Home (Monday and Friday) per week.",
                "Employees must mark their WFH days in the HR attendance calendar by 9:30 AM and remain reachable on Microsoft Teams or Slack during core hours (10:30 AM – 4:30 PM).",
                "",
                "4. Extended Remote Work Requests",
                "Requests for temporary full-time remote work exceeding 5 consecutive days (such as family medical care or relocation) require written approval from both the Department Head and HR Manager.",
                "Employees working remotely must use the company VPN and ensure a quiet, secure workspace that protects confidential company data.",
            ],
        ),
    ],
    "onboarding_joining_guide.pdf": [
        (
            "Employee Onboarding & Joining Guide — Page 1",
            [
                "1. Mandatory Joining Documents",
                "All newly hired employees must upload scanned copies and present originals for verification on Day 1 of joining:",
                "- Signed Offer Letter and Appointment Acceptance Form.",
                "- Government-issued Photo ID (Passport, Aadhaar Card, or Driving License).",
                "- Tax Identification Card (PAN Card or SSN equivalent) for payroll setup.",
                "- Highest Educational Degree Certificate and Final Consolidated Marksheet.",
                "- Previous Employment Relieving Letter, Experience Certificate, and last 3 months' Payslips (for experienced hires).",
                "- Two recent passport-size colour photographs and Cancelled Cheque / Bank Account details for salary credit.",
            ],
        ),
        (
            "Employee Onboarding & Joining Guide — Page 2",
            [
                "2. Background Verification and IT Provisioning",
                "Background verification (BGV) is initiated 10 days prior to the joining date through our authorised verification partner and covers identity, education, and prior employment history.",
                "Company laptops, email accounts, and badge access are issued during the Day 1 Orientation Session at 10:00 AM.",
                "",
                "3. Probation Period",
                "All new full-time hires undergo a 6-month probation period from their date of joining. During probation, the notice period is 15 days; after confirmation, the standard notice period is 60 days.",
            ],
        ),
    ],
    "employee_benefits_policy.pdf": [
        (
            "Employee Benefits & Compensation Perks — Page 1",
            [
                "1. Health and Medical Insurance",
                "All permanent employees are covered under the Group Medical Insurance Plan from Day 1 of joining with a base sum insured of INR 5,00,000 (or USD 50,000 equivalent for international offices) covering the employee, spouse, and up to two dependent children.",
                "Optional top-up coverage for parents can be added during the annual enrollment window in April.",
                "",
                "2. Provident Fund, Gratuity, and Wellness Allowance",
                "Employees participate in statutory Provident Fund (12% employer match on basic salary) and Gratuity benefits after 5 years of continuous service.",
                "Each employee receives an annual Wellness and Home-Office Reimbursement of up to INR 18,000 per year for ergonomic equipment, internet bills, or gym memberships upon submitting valid GST receipts.",
            ],
        ),
        (
            "Employee Benefits & Compensation Perks — Page 2",
            [
                "3. Learning and Certification Support",
                "Employees who have completed probation may claim up to INR 25,000 per year toward approved job-related certifications, online courses, or technical conferences with prior manager approval.",
                "",
                "4. Employee Assistance Program (EAP)",
                "Confidential 24/7 mental health counselling and financial wellness support is available free of charge to all employees and their immediate family members through our EAP partner.",
            ],
        ),
    ],
}


def build_pdf(output_path: Path, pages: list[tuple[str, list[str]]]) -> None:
    doc = pymupdf.open()
    for header_title, lines in pages:
        page = doc.new_page(width=595, height=842)  # A4
        y = 56
        page.insert_text((50, y), header_title, fontsize=15, fontname="helv", color=(0.1, 0.22, 0.45))
        y += 14
        page.draw_line((50, y), (545, y), color=(0.75, 0.8, 0.88), width=1)
        y += 26

        for line in lines:
            if not line:
                y += 10
                continue
            is_heading = line[0].isdigit() and ". " in line[:5]
            fontsize = 12 if is_heading else 10.5
            color = (0.12, 0.16, 0.24) if is_heading else (0.2, 0.24, 0.3)
            # Wrap text inside a rectangle so long paragraphs wrap cleanly
            rect = pymupdf.Rect(50, y, 545, 790)
            needed = page.insert_textbox(
                rect,
                line,
                fontsize=fontsize,
                fontname="helv",
                color=color,
                lineheight=1.35,
            )
            # Estimate lines consumed from character width
            approx_chars_per_line = 78 if not is_heading else 68
            line_count = max(1, (len(line) // approx_chars_per_line) + 1)
            y += line_count * (fontsize * 1.45) + (6 if is_heading else 4)
            if y > 770:
                break

    doc.save(output_path)
    doc.close()


def main() -> None:
    SAMPLE_DIR.mkdir(parents=True, exist_ok=True)
    for filename, pages in POLICIES.items():
        build_pdf(SAMPLE_DIR / filename, pages)
        print(f"Generated {SAMPLE_DIR / filename}")


if __name__ == "__main__":
    main()
