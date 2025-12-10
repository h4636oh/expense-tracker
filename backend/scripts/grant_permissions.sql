-- SQL script to grant necessary permissions to your database user
-- Run this as a PostgreSQL superuser (usually 'postgres')

-- Replace 'your_database_user' with your actual database username
-- Replace 'expense_tracker' with your actual database name

-- Grant usage on schema public
GRANT USAGE ON SCHEMA public TO your_database_user;

-- Grant create privileges on schema public
GRANT CREATE ON SCHEMA public TO your_database_user;

-- Grant all privileges on all tables in public schema
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO your_database_user;

-- Grant all privileges on all sequences in public schema
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO your_database_user;

-- Grant privileges on future tables and sequences
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO your_database_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO your_database_user;

-- If you need to create types (ENUMs), you might need:
-- Note: Creating types typically requires superuser privileges
-- If your user is not a superuser, you may need to create types manually
-- or use a superuser to grant these permissions

