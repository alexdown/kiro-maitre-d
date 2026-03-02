# Requirements Document

## Introduction

A mobile-first web application designed for an exclusive CEO dinner event in Vietnam. Guests scan a QR code to access the app on their phones, take photos of dishes being served, and receive AI-powered analysis including ingredient breakdowns, nutritional information, and health insights. An animated AI avatar styled after the Kiro ghost character delivers a brief voice summary of each analysis. The system uses a pre-loaded dinner menu to improve dish recognition accuracy and speed.

## Glossary

- **Web_App**: The mobile-first single-page web application accessed by scanning a QR code at the dinner event
- **Guest**: A CEO or executive attending the dinner event who uses the Web_App on their mobile device
- **Dish_Photo**: An image captured by the Guest using the device camera through the Web_App
- **Menu_Database**: A pre-loaded collection of dishes, ingredients, and descriptions for the specific dinner event
- **Dish_Analyzer**: The AI-powered component that processes a Dish_Photo and matches it against the Menu_Database to produce a Dish_Analysis
- **Dish_Analysis**: The structured result containing ingredient breakdown, nutritional information, and health insights for a photographed dish
- **AI_Avatar**: An animated visual character styled after the Kiro ghost (from kiro.dev) that presents voice summaries of the Dish_Analysis
- **Voice_Engine**: The text-to-speech component that generates natural, conversational audio from the Dish_Analysis summary
- **Camera_Module**: The browser-based component that accesses the device camera for capturing Dish_Photos

## Requirements

### Requirement 1: QR Code Access and Landing Experience

**User Story:** As a Guest, I want to scan a QR code and immediately access the Web_App without installing anything or logging in, so that I can start using the app within seconds.

#### Acceptance Criteria

1. WHEN a Guest scans the QR code, THE Web_App SHALL load a landing screen within 3 seconds on a standard 4G connection
2. THE Web_App SHALL operate without requiring any login, registration, or authentication from the Guest
3. THE Web_App SHALL render correctly on both iOS Safari and Android Chrome browsers
4. WHEN the Web_App loads, THE Web_App SHALL display a brief welcome animation and a clear call-to-action to begin photographing a dish

### Requirement 2: Camera Integration and Photo Capture

**User Story:** As a Guest, I want to take a photo of the dish in front of me using my phone's camera directly within the app, so that I can get an AI analysis without leaving the experience.

#### Acceptance Criteria

1. WHEN a Guest taps the capture button, THE Camera_Module SHALL request camera access from the device browser
2. WHEN camera access is granted, THE Camera_Module SHALL display a live camera viewfinder within the Web_App
3. WHEN a Guest captures a Dish_Photo, THE Camera_Module SHALL produce an image suitable for analysis
4. IF camera access is denied by the device, THEN THE Web_App SHALL display a clear message explaining how to enable camera permissions
5. THE Camera_Module SHALL apply automatic exposure and focus optimization suitable for indoor dining environments with low or mixed lighting

### Requirement 3: AI-Powered Dish Analysis

**User Story:** As a Guest, I want the app to analyze my dish photo and tell me what ingredients are in it, along with nutritional and health information, so that I can learn about what I am eating.

#### Acceptance Criteria

1. WHEN a Dish_Photo is captured, THE Dish_Analyzer SHALL match the photo against the Menu_Database to identify the dish
2. WHEN the Dish_Analyzer identifies a dish, THE Dish_Analyzer SHALL produce a Dish_Analysis containing an ingredient breakdown, nutritional information, and health insights
3. WHEN the Dish_Analyzer processes a Dish_Photo, THE Web_App SHALL display a loading animation to indicate analysis is in progress
4. THE Dish_Analyzer SHALL return a Dish_Analysis within 5 seconds of receiving the Dish_Photo
5. IF the Dish_Analyzer cannot confidently match a Dish_Photo to any item in the Menu_Database, THEN THE Dish_Analyzer SHALL provide a best-effort general analysis and indicate that the dish was not found in the event menu

### Requirement 4: Menu Database Management

**User Story:** As an event organizer, I want to pre-load the dinner menu into the system, so that the AI can accurately recognize and analyze the specific dishes being served.

#### Acceptance Criteria

1. THE Menu_Database SHALL store dish entries containing dish name, description, list of ingredients, cooking methods, and nutritional data
2. WHEN the Web_App starts, THE Web_App SHALL load the Menu_Database so that it is available for the Dish_Analyzer
3. THE Menu_Database SHALL support a minimum of 20 dish entries for a single dinner event
4. WHEN a dish entry is stored in the Menu_Database, THE Menu_Database SHALL validate that all required fields are present

### Requirement 5: Analysis Results Display

**User Story:** As a Guest, I want to see the dish analysis presented in a clean, elegant format on my phone screen, so that the experience feels premium and easy to read.

#### Acceptance Criteria

1. WHEN a Dish_Analysis is ready, THE Web_App SHALL display the dish name, ingredient list, nutritional summary, and health insights in a structured layout
2. THE Web_App SHALL use a dark, elegant color theme appropriate for a fine dining setting
3. THE Web_App SHALL render the Dish_Analysis with readable typography at standard mobile viewing distance
4. WHEN displaying nutritional information, THE Web_App SHALL present values using clear visual indicators such as progress bars or icons
5. THE Web_App SHALL allow the Guest to scroll through the full Dish_Analysis without content being clipped or hidden

### Requirement 6: AI Avatar and Voice Summary

**User Story:** As a Guest, I want an animated AI character to read out a brief summary of the dish analysis in a natural voice, so that the experience feels interactive and impressive.

#### Acceptance Criteria

1. WHEN a Dish_Analysis is ready, THE AI_Avatar SHALL appear on screen with an entrance animation styled after the Kiro ghost character
2. WHEN the AI_Avatar appears, THE Voice_Engine SHALL generate a conversational voice summary of the Dish_Analysis lasting no longer than 20 seconds
3. THE Voice_Engine SHALL produce speech that sounds natural and conversational rather than robotic
4. WHEN the voice summary is playing, THE AI_Avatar SHALL display synchronized idle animation to indicate active speech
5. WHEN the Guest taps the AI_Avatar during playback, THE Voice_Engine SHALL pause or resume the voice summary
6. IF the Voice_Engine fails to generate audio, THEN THE Web_App SHALL display the summary as text below the AI_Avatar

### Requirement 7: Dish Analysis Serialization

**User Story:** As a developer, I want dish analysis data to be serialized and deserialized reliably, so that analysis results can be transmitted between the server and client without data loss.

#### Acceptance Criteria

1. WHEN a Dish_Analysis is produced by the Dish_Analyzer, THE Dish_Analyzer SHALL serialize the Dish_Analysis into JSON format for transmission to the Web_App
2. WHEN the Web_App receives a serialized Dish_Analysis, THE Web_App SHALL deserialize it into a structured object for display
3. FOR ALL valid Dish_Analysis objects, serializing then deserializing SHALL produce an equivalent Dish_Analysis object (round-trip property)

### Requirement 8: AWS Backend Infrastructure

**User Story:** As an event organizer, I want the AI inference to run on AWS using Amazon Bedrock, with credentials provided via environment variables, so that no secrets or region configurations are hardcoded in the codebase.

#### Acceptance Criteria

1. THE Dish_Analyzer backend SHALL use Amazon Bedrock (Claude model) for all AI vision inference
2. THE backend SHALL read AWS credentials and region exclusively from environment variables (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN`, `AWS_REGION`)
3. THE backend SHALL NOT contain any hardcoded AWS credentials, access keys, or region strings in the source code
4. IF required AWS environment variables are missing at startup, THEN THE backend SHALL log a clear error message and fail to start

### Requirement 9: Performance and Reliability

**User Story:** As a Guest, I want the app to be fast and reliable throughout the dinner, so that the experience is seamless and does not interrupt the event flow.

#### Acceptance Criteria

1. THE Web_App SHALL load all critical assets within 3 seconds on a standard 4G connection
2. WHEN multiple Guests use the Web_App simultaneously, THE Dish_Analyzer SHALL maintain response times within 8 seconds per analysis
3. IF a network error occurs during analysis, THEN THE Web_App SHALL display a friendly error message and offer a retry option
4. THE Web_App SHALL function correctly for a minimum of 50 concurrent Guests
