from database import engine

try:
    with engine.connect() as connection:
        print("PostgreSQL connection successful!")
        print("Database connection is working.")
except Exception as e:
    print("PostgreSQL connection failed:")
    print(e)
