# BookNest: six checked role combinations (Practice 13)

`backend/tests/test_integration.py::test_permissions_six_cases` runs against `booknest_lab10_test` with a rollback after each case. These are actual HTTP results from the two green pytest runs, not a proposed matrix.

| Role | Operation | Expected | Actual |
| --- | --- | ---: | ---: |
| guest | GET /api/v1/books | 200 | 200 |
| member | GET /api/v1/books | 200 | 200 |
| librarian | GET /api/v1/books | 200 | 200 |
| guest | POST /api/v1/books | 401 | 401 |
| member | POST /api/v1/books | 403 | 403 |
| librarian | POST /api/v1/books | 201 | 201 |

Book creation requires an existing author. The test creates that author as the fixture librarian before each POST. GET /loans/{id} and return ownership are covered separately in `backend/tests/test_api.py::test_cors_and_loan_ownership` and `backend/tests/test_integration.py::test_loan_conflict_keeps_one_active_copy`.
