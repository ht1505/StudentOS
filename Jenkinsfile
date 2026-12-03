pipeline {
    agent any
    environment {
        POSTGRES_PASSWORD = 'ci-example-password'
        JWT_SECRET = 'ci-test-only-secret-with-more-than-32-bytes'
        GEMINI_API_KEY = ''
    }
    stages {
        stage('Validate Compose') {
            steps { sh 'docker compose config --quiet' }
        }
        stage('Build and test') {
            steps {
                sh 'docker compose build --pull'
                sh 'docker compose run --rm --no-deps ai npm run check'
                sh 'docker compose run --rm --no-deps ai npm test'
            }
        }
    }
}
