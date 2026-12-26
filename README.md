# Smart Clinic Management System

A web system for small and mid-sized clinics in Nepal that handles appointments, priority-based queues and digital prescriptions. Built as a 7th-semester BSc CSIT team project (2026) at Soch College of IT.

## Features

- Roles for patients, doctors, receptionists and administrators
- JWT authentication and email verification
- Online appointment booking with email reminders
- Priority queue for walk-in and appointment patients
- Live queue updates over WebSockets
- Digital prescriptions and visit history
- Khalti payment integration (sandbox by default)

## How the queue works

`priority score = minutes waited + urgency weight`

Patients are served in descending order of score. Estimated wait is `queue position × doctor's average consultation time`, calculated separately for each doctor.

## Tech stack

**Backend:** Python, Django, Django REST Framework, Simple JWT, Django Channels, Daphne, PostgreSQL, Redis  
**Frontend:** React, Vite, Tailwind CSS, Axios

## Setup

Requires Python 3.12+, a current Node.js LTS release, PostgreSQL and Redis (running on `127.0.0.1:6379`).



## Limitations

Designed for a single clinic, with no hardware or third-party health system integration. Wait estimates rely on a fixed average consultation time.
