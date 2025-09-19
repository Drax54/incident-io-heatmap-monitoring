import { createServer } from './server';
import { env } from './config/env';
import { logger } from './config/logger';

/**
 * Main application entry point
 * Starts the Fastify server and handles graceful shutdown
 */
async function startServer(): Promise<void> {
  try {
    // Create and start server
    const server = await createServer();
    
    // Start listening
    await server.listen({
      port: env.PORT,
      host: '0.0.0.0', // Allow external connections
    });

    logger.info('🚀 Server started successfully', {
      port: env.PORT,
      environment: env.NODE_ENV,
      logLevel: env.LOG_LEVEL,
      webOrigin: env.WEB_ORIGIN,
    });

    // Graceful shutdown handlers
    const gracefulShutdown = async (signal: string): Promise<void> => {
      logger.info(`📶 Received ${signal}, starting graceful shutdown...`);
      
      try {
        await server.close();
        logger.info('✅ Server closed successfully');
        process.exit(0);
      } catch (error) {
        logger.error('❌ Error during shutdown', { error });
        process.exit(1);
      }
    };

    // Handle process signals
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    
    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.error('💥 Uncaught Exception', { error: error.message, stack: error.stack });
      process.exit(1);
    });

    process.on('unhandledRejection', (reason) => {
      logger.error('💥 Unhandled Rejection', { reason });
      process.exit(1);
    });

  } catch (error) {
    logger.error('❌ Failed to start server', { 
      error: error instanceof Error ? {
        message: error.message,
        stack: error.stack,
        name: error.name
      } : error
    });
    console.error('Full error:', error);
    process.exit(1);
  }
}

// Start the server
startServer();
