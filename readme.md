# VeriBatch

**VeriBatch – Smart Data Validation and Bulk Import Management Platform**

VeriBatch is a MERN-stack web application that helps authenticated users validate product data from CSV files, correct or skip invalid records, safely import approved products into MongoDB, and manage the resulting product catalog.

The project addresses a common data-import problem: supplier CSV files can contain missing values, invalid formats, negative prices, incorrect quantities, and duplicate product identifiers. Instead of accepting or rejecting a complete file without useful feedback, VeriBatch reviews records individually and gives the user control over corrections and import decisions.

**Repository:** [github.com/pavannerpagare/veribatch](https://github.com/pavannerpagare/veribatch)

## Key features

### Authentication and user data isolation
- User registration and login with password hashing.
- JWT-protected application routes.
- Import batches, rows, and products are scoped to the authenticated user.

### CSV upload and validation
- Upload product CSV files through a multipart form.
- Validate required columns: `sku`, `name`, `price`, and `quantity`.
- Support the optional `supplierName` column.
- Match column headers without case sensitivity.
- Normalize SKUs to uppercase.
- Validate product names, non-negative numeric prices, and non-negative integer quantities.
- Detect duplicate SKUs inside the uploaded file and SKUs already present in the user's catalog.
- Report validation errors at the individual row level.

### Review and correction
- View valid, invalid, and skipped records in an import batch.
- Edit invalid records and revalidate the batch.
- Skip records that should not be imported.
- Import only approved, non-skipped records.

### Bulk import and product catalog
- Store imported products in a separate MongoDB Product collection.
- Enforce SKU uniqueness per user with a compound unique index.
- Track imported, skipped, and failed rows.
- Prevent completed batches from being imported again.
- Support retry handling for batches with partial failures.
- Search, paginate, edit, and delete products in the catalog.

### AI Data Quality Assistant
VeriBatch includes an optional AI assistant powered by the Groq API and the configured `openai/gpt-oss-120b` model.

- Explains validation or import errors in plain language.
- Provides possible next steps and correction suggestions for an invalid row.
- Lets the user review a suggested value in the existing edit form.
- Does not save suggestions automatically.
- Does not replace the deterministic JavaScript validation rules. The backend must revalidate edited data before it can be imported.

The AI endpoint is authenticated and checks that the selected batch and row belong to the signed-in user. The backend sends the selected row's product values and validation/import errors to Groq. Do not send confidential supplier or customer information unless your data policy allows it.

## Application architecture

The React client communicates with the Express REST API. Protected endpoints use JWT authentication. The backend applies deterministic validation and import rules, stores workflow records in MongoDB, and calls Groq only when the user requests AI assistance for a row.

```mermaid
flowchart TD
    A[User in Browser] --> B[React and Vite Frontend]
    B --> C[Express REST API]
    C --> D[JWT Authentication]
    D --> E[CSV Upload and Parsing]
    E --> F[Product Validation Service]
    F --> G[(MongoDB)]
    G --> H[ImportBatch]
    G --> I[ImportRow]
    F --> J[Review, Edit, Skip and Revalidate]
    J --> K[Bulk Import Service]
    K --> L[(Product Collection)]
    J --> M[AI Data Quality Assistant]
    M --> N[Groq API]
    N --> M
    M --> J
```

### Main database collections

| Collection / model | Responsibility |
|---|---|
| `User` | Account details and authentication data. |
| `ImportBatch` | Uploaded file information, batch status, and summary counts. |
| `ImportRow` | Original and corrected row data, validation errors, and import status. |
| `Product` | Product records successfully imported for a user. |
| `ImportRecord` | Legacy records retained for historical access from the earlier CSV version. |

### High-level project structure

```text
veribatch/
├── client/
│   └── src/
│       ├── components/
│       ├── pages/
│       └── services/
├── server/
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── middleware/
│       ├── models/
│       ├── routes/
│       ├── services/
│       └── utils/
├── samples/
└── docs/
    └── screenshots/
```

## Technologies used

| Area | Technologies |
|---|---|
| Frontend | React, Vite, React Router DOM, JavaScript, CSS |
| Backend | Node.js, Express.js, JavaScript |
| Database | MongoDB, Mongoose |
| Authentication and security | JSON Web Tokens (JWT), bcryptjs, Helmet, CORS |
| File handling and CSV parsing | Multer, csv-parser |
| AI application integration | Groq API, `openai/gpt-oss-120b` |
| Automated testing | Jest, Supertest |
| API and manual testing | Hoppscotch |
| AI-assisted development | Code0 / CodeZero VS Code extension |

## CSV format and sample files

Required columns:

- `sku`
- `name`
- `price`
- `quantity`

Optional column:

- `supplierName`

Example:

```csv
sku,name,price,quantity,supplierName
SKU001,Laptop,55000,10,Tech Supplies
SKU002,Keyboard,1200.50,25,ABC Traders
SKU003,Mouse,650,40,Tech Supplies
```

The header names are matched without regard to case. Unsupported, missing, or duplicate headers are rejected.

Sample CSV files are available in the [samples directory](https://github.com/pavannerpagare/veribatch/tree/main/samples):

- `products-valid.csv` – valid records and decimal prices.
- `products-mixed-invalid.csv` – multiple row-level validation errors.
- `products-duplicate-skus.csv` – duplicate SKUs within one upload.
- `products-unsupported-column.csv` – includes an unsupported `city` column.
- `products-missing-column.csv` – missing required `quantity` column.

## API endpoints

All endpoints require a valid bearer token unless marked **Public**.

### Authentication

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Authenticated |

### Import batches

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/imports/upload` | Upload and validate a product CSV |
| GET | `/api/imports/me` | List the current user's import history |
| GET | `/api/imports/:batchId` | View an import batch and its rows |
| PATCH | `/api/imports/:batchId/rows/:rowId` | Edit a row and revalidate the batch |
| PATCH | `/api/imports/:batchId/rows/:rowId/skip` | Skip a row |
| POST | `/api/imports/:batchId/revalidate` | Revalidate non-skipped, non-imported rows |
| POST | `/api/imports/:batchId/commit` | Import approved products |
| POST | `/api/imports/:batchId/rows/:rowId/ai-assist` | Explain errors and suggest possible corrections |

### Products

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/products` | List and search the current user's products |
| GET | `/api/products/:id` | View one product |
| PATCH | `/api/products/:id` | Update a product |
| DELETE | `/api/products/:id` | Delete a product |

## Setup and installation

### Prerequisites

- Node.js 20 or later and npm.
- A MongoDB instance, either local or MongoDB Atlas.
- A Groq API key to use the AI Data Quality Assistant. The non-AI CSV features can be run without it.

### 1. Clone the public repository

```bash
git clone https://github.com/pavannerpagare/veribatch.git
cd veribatch
git switch main
```

### 2. Install backend dependencies

```bash
cd server
npm install
npm install multer
npm install --save-dev jest supertest
```

Multer is required for CSV uploads. Jest and Supertest are required by the backend test script. The install commands above ensure these packages are available in a fresh checkout.

### 3. Configure backend environment variables

Create a private file named `server/.env`. Use `server/.env.example` as the reference:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/veribatch
CLIENT_URL=http://localhost:5173
JWT_SECRET=replace_with_a_long_random_secret
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b
```

- Set `MONGODB_URI` to your local MongoDB connection string or MongoDB Atlas URI.
- Replace `JWT_SECRET` with a private, sufficiently long random value.
- Set `GROQ_API_KEY` to your own key from [Groq Console](https://console.groq.com/keys).
- `GROQ_API_KEY` is needed only for the AI assistant. Keep it on the backend and never expose it in frontend code.
- Never commit `server/.env` or publish API keys, database credentials, or JWT secrets.

### 4. Install frontend dependencies

Open a second terminal from the repository root:

```bash
cd client
npm install
```

The frontend uses `http://localhost:5000` as its default API base URL. To use another backend URL, create `client/.env` and set:

```env
VITE_API_BASE_URL=http://localhost:5000
```

## Running the application

Make sure MongoDB is running and the environment variables are configured.

**Terminal 1 – Backend**

```bash
cd server
npm run dev
```

The API normally runs at `http://localhost:5000`.

**Terminal 2 – Frontend**

```bash
cd client
npm run dev
```

Open the Vite development URL shown in the terminal, normally `http://localhost:5173`.

Register an account or log in, upload a product CSV, review the validation results in Import History, and import the approved records. To use AI assistance, open an invalid row in Import History and select **Explain with AI**.

## Testing

### Automated backend tests

From the repository root:

```bash
cd server
npm test
```

The current automated tests cover product validation rules, AI response sanitization, and basic authentication protection for protected endpoints. They do not make live Groq API requests and do not yet provide full database-backed end-to-end coverage.

### Frontend checks

From the repository root:

```bash
cd client
npm run lint
npm run build
```

### Manual workflow testing

Hoppscotch can be used to test the API:

1. Register or log in and copy the JWT.
2. Upload a CSV as multipart form data, using the field name `file`, to `POST /api/imports/upload`.
3. Send the JWT using `Authorization: Bearer <token>`.
4. Open the batch details to inspect the saved row IDs.
5. Edit or skip rows and run revalidation.
6. Request AI assistance for an invalid row. Review any suggestion before saving it.
7. Commit the batch when no invalid rows remain.
8. Call `GET /api/products` and verify the imported products.
9. Try committing the completed batch again and verify that it is rejected.
10. Use a second account to check that users cannot access each other's batches or products.

## Screenshots and demonstration

The screenshot below is from the running VeriBatch application. It shows a CSV upload result with row-level validation counts.

![VeriBatch CSV upload and validation results](docs/screenshots/csv-validation.webp)

A hosted application or public demonstration video is not currently linked in this repository. The application can be demonstrated locally by following the setup and running instructions above. Add further screenshots of the dashboard, AI assistant response, and product catalog here when those captures are available.

## AI development experience – Code0

I used **Code0 (the CodeZero VS Code extension)** as an AI development assistant during the development of VeriBatch. I used it to analyze the existing repository, understand the current implementation, compare the codebase with project requirements, and plan the next development steps.

I reviewed the assistant's analysis and used it to guide my work. Code0 supported my development process; I remained responsible for implementation decisions, integrating changes, and checking the application.

### Specific tasks where I used Code0

1. **Repository analysis and planning:** Asked Code0 to inspect the VeriBatch repository structure and analyze the existing implementation before planning the next development phase.
2. **Core data-storage review:** Used Code0 to assess the existing data-storage implementation against the initial project requirements and identify which requirements were already covered.
3. **Requirement gap analysis:** Used Code0 to identify the minimum additional changes needed for Phase 5 while keeping the existing Phase 1–4 functionality intact.
4. **Frontend integration planning:** Used Code0's analysis to plan the next frontend integration phase after reviewing the backend and storage work.

I used Code0 as an assistant for codebase understanding and development planning, not as a replacement for understanding, reviewing, and verifying the implementation.

## Security and implementation notes

- Passwords are hashed before storage.
- Protected API routes require JWT authentication.
- Import batches, rows, and products are queried using the authenticated user ID.
- Product SKU uniqueness is enforced at the database level per user.
- AI suggestions are advisory and must pass the normal backend validation before import.
- CSV row values sent for AI assistance are processed by the external Groq API.
- Environment files and dependency folders are excluded by Git ignore rules.
- Do not expose JWT secrets, Groq API keys, or MongoDB credentials in source code, screenshots, or logs.

## Current verification status

The public `main` branch contains the product-based import workflow, row review APIs, product catalog screens, and Groq-powered AI assistant.

Before treating the project as fully verified, run the automated tests, frontend lint/build checks, complete the manual import workflow, and make a live AI request with your own Groq API key. Full database-backed integration testing and concurrent edit/import testing remain areas for further verification.
