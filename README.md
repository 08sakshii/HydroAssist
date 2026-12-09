# HydroAssist

AI-assisted groundwater information system for Maharashtra, based on the India
Ground Water Resource Estimation System (INGRES) assessment data.

> **Status: Prototype.** Only the frontend exists right now, and it runs on
> **mock data**. The backend, real data pipeline and chatbot logic are planned
> (see below).

## Problem

Annual groundwater assessment data in India is public but hard for farmers,
students, local officers and researchers to query and understand. HydroAssist
aims to make this data easier to explore and explain in plain language.

Based on Smart India Hackathon 2025, Problem Statement 25066 (Ministry of Jal
Shakti): "Development of an AI-driven ChatBOT for INGRES as a virtual
assistant".

## Scope

- Maharashtra only
- Assessment unit (taluka/block) level data
- Annual assessments
- Not included: village-level data, exact-spot borewell yield prediction,
  real-time water level evaluation

## Current Features (frontend prototype)

- Interactive Maharashtra district map with category colours, district names,
  borders and zoom controls
- Dashboard and district views
- Chat interface
- District comparison
- Yearly trends view
- Data page
- User and admin roles (UI)
- Multilingual UI (English, Hindi, Marathi)
- Voice input UI

All data shown is mock data until the real pipeline is built.

## Planned

- Cleaning and loading real INGRES / CGWB assessment data
- Java backend with MySQL database
- Grounded chatbot: the LLM explains only data retrieved from the database and
  shows the source record
- Scenario simulator (what-if on recharge and extraction)
- Multi-year data
- Evaluation of answer accuracy and refusal behaviour

## Tech Stack

| Layer              | Technology                                               |
| ------------------ | -------------------------------------------------------- |
| Frontend (built)   | React, Vite, react-simple-maps                           |
| Backend (planned)  | Java                                                     |
| Database (planned) | MySQL                                                    |
| LLM (planned)      | Gemini or Groq API (explanation only, no model training) |

## Run Locally

Requirements: Node.js (v18 or later recommended)

```bash
# 1. Download or clone this repository
git clone https://github.com/08sakshii/HydroAssist.git
cd HydroAssist

# 2. Install packages
npm install

# 3. Start the development server
npm run dev
```

Open the local link shown in the terminal (usually http://localhost:5173).

## Data Sources

- India Ground Water Resource Estimation System (INGRES), CGWB and IIT Hyderabad
- India-WRIS
- data.gov.in

Please verify figures on the official INGRES website before relying on them.
Check each source's terms of use before reusing its data.

## Disclaimer

HydroAssist is an educational prototype. It is not an official government tool,
and it does not replace a site survey or expert advice for borewell decisions.

## Team

- Sakshi Vaidya
- Nandini Bawane
- Ishwari Bodhak
- Komal Padval
- Guide: Dr. Suvarna Gothane
- College: D.Y.Patil College Of Engineering,Akurdi.
