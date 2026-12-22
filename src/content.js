export const stats = [
  { value: '99.4%', label: 'AI labeling accuracy' },
  { value: '12,847', label: 'Satellite detection' },
  { value: '4.2ms', label: '3D reconstruction latency' },
  { value: '98.7%', label: 'Cloud AI processing uptime' },
]

export const beliefs = [
  { title: 'Mission', image: 'europe-night', text: 'Democratize access to satellite intelligence through AI-driven automation that reduces cost, increases accuracy, and accelerates geospatial insights at global scale.' },
  { title: 'Vision', image: 'hormuz', text: 'A world where every satellite data stream is instantly understood, labeled, and transformed into actionable 3D intelligence.' },
  { title: 'Innovation', image: 'asia-night', text: 'We operate at the intersection of deep learning, orbital mechanics, and cloud-native infrastructure, where no established playbook exists.' },
]

export const edges = [
  { title: 'AI-powered automation', image: 'himalaya', place: 'The Himalaya and the Ganges plain', text: 'Eliminate manual workflows with autonomous labeling, annotation, and classification at planetary scale.' },
  { title: 'Scalable cloud systems', image: 'bahamas', place: 'Florida, Cuba and the Bahamas', text: 'Dynamic infrastructure that grows with your mission, from prototype to enterprise deployment in hours.' },
  { title: 'Precision satellite analytics', image: 'nile', place: 'The Nile, Sinai and the Red Sea', text: 'Sub-meter accuracy in object detection, change detection, and terrain classification.' },
  { title: 'Real-time processing', image: 'patagonia', place: 'The Patagonian ice fields', text: 'Stream satellite imagery through our inference APIs with latency measured in milliseconds.' },
  { title: 'Enterprise security', image: 'andes', place: 'The Andes and the Atacama Desert', text: 'SOC 2 aligned data pipelines with end-to-end encryption and role-based access control.' },
  { title: 'Future-ready architecture', image: 'tibesti', place: 'The Tibesti Mountains, Sahara', text: 'Modular microservices designed to integrate seamlessly with next-generation satellite constellations.' },
]

export const foundations = [
  { title: 'AI / ML models', text: 'Custom-trained foundation models optimized for geospatial feature extraction and classification.' },
  { title: 'Cloud infrastructure', text: 'Elastic Kubernetes clusters across multi-cloud environments with sub-second auto-scaling.' },
  { title: 'Deep learning pipelines', text: 'End-to-end MLOps pipelines from raw sensor data to production-grade inference endpoints.' },
]

// Order matters: scene.js picks a terrain rendering by index.
export const systems = [
  {
    tab: 'Image labeling',
    title: 'Satellite image labeling system',
    text: 'Our transformer-based labeling engine processes multi-spectral satellite imagery at scale, outputting structured GeoJSON annotations with semantic class labels, confidence scores, and bounding polygons.',
    steps: ['Ingest raw satellite tiles via GeoTIFF / COG', 'Pre-process: normalize, cloud-mask, calibrate', 'Run multi-scale object detection', 'Post-process: merge, filter, convert to GeoJSON', 'Push to annotation review queue'],
    metrics: [['8 TB/hr', 'Throughput'], ['240+', 'Classes'], ['0.94', 'mAP score']],
  },
  {
    tab: '3D reconstruction',
    title: '2D to 3D conversion pipeline',
    text: 'Proprietary depth estimation models transform single-view nadir imagery into dense 3D point clouds, meshes, and textured DEMs suitable for downstream GIS, simulation, and AR/VR applications.',
    steps: ['Input: single or stereo satellite frames', 'Extract epipolar features and self-supervised depth cues', 'Dense disparity estimation via multi-scale CNN', 'Point cloud fusion and surface reconstruction', 'Export: OBJ, PLY, GeoTIFF DEM'],
    metrics: [['±0.3m', 'Accuracy'], ['4.2ms', 'Latency'], ['0.1m GSD', 'Resolution']],
  },
  {
    tab: 'ML workflow',
    title: 'Machine learning workflow',
    text: 'End-to-end MLOps framework covering data versioning, distributed training, experiment tracking, model registry, and automated A/B deployment to edge inference nodes.',
    steps: ['Data versioning with DVC and S3 backend', 'Distributed training on A100 GPU clusters', 'Experiment tracking via MLflow', 'Model registry with staging and production gates', 'Canary rollout to inference endpoints'],
    metrics: [['-60%', 'Training time'], ['47', 'Model versions'], ['Daily', 'Deploy frequency']],
  },
  {
    tab: 'Cloud infrastructure',
    title: 'Cloud infrastructure',
    text: 'Multi-cloud Kubernetes architecture spanning AWS, GCP, and Azure zones. Event-driven autoscaling, zero-trust networking, and automated disaster recovery deliver enterprise-grade reliability.',
    steps: ['Multi-region Kubernetes clusters (EKS/GKE)', 'Event-driven autoscaling via KEDA', 'Zero-trust service mesh with Istio', 'GitOps deployment with ArgoCD', 'Automated DR with <15min RTO'],
    metrics: [['99.97%', 'Uptime'], ['<30s', 'Scale-out'], ['-35%', 'Cost']],
  },
  {
    tab: 'Data annotation',
    title: 'Data annotation systems',
    text: 'Human-in-the-loop annotation platform combining AI pre-labeling, expert review queues, and quality consensus scoring to maintain gold-standard dataset integrity.',
    steps: ['AI pre-label batch with confidence threshold', 'Route low-confidence samples to expert queue', 'Consensus scoring across 3 annotators', 'Quality audit with inter-annotator agreement', 'Version-controlled dataset release'],
    metrics: [['10x', 'Label speed'], ['97.2%', 'Agreement'], ['14M+', 'Dataset size']],
  },
  {
    tab: 'Geospatial analytics',
    title: 'Geospatial analytics engine',
    text: 'Real-time GIS analytics platform fusing multi-source satellite observations with ground-truth databases, delivering actionable intelligence dashboards for enterprise operators.',
    steps: ['Stream ingestion: Sentinel, WorldView, Planet', 'Spatial indexing via H3 / GeoParquet', 'Change detection delta analysis', 'Temporal trend modeling', 'Dashboard rendering and API delivery'],
    metrics: [['12+', 'Sources'], ['<2s', 'Latency'], ['Global', 'Coverage']],
  },
]

export const layers = ['Data ingestion layer', 'Processing & inference', 'Storage & indexing', 'API & delivery']

export const figures = [
  { value: '99.4%', label: 'Model accuracy' },
  { value: '2.1 PB', label: 'Datasets processed' },
  { value: '47', label: 'AI models deployed' },
  { value: '12+', label: 'Team members' },
]

export const timeline = [
  { when: '2023', title: 'Company founded', text: 'Harish Raj Balraj and Ganesh Gitaka establish SKYVONYX with a vision to transform satellite intelligence through AI.' },
  { when: '2024 Q1', title: 'Core AI engine', text: 'Deployed first production-grade satellite image labeling model achieving 98% accuracy on multi-class detection benchmarks.' },
  { when: '2024 Q2', title: '3D pipeline launch', text: 'Released patent-pending 2D-to-3D spatial reconstruction pipeline capable of processing 1TB of imagery per hour.' },
  { when: '2024 Q3', title: 'Cloud scale', text: 'Migrated infrastructure to multi-cloud Kubernetes clusters, achieving 99.9% uptime across all inference endpoints.' },
  { when: '2025', title: 'Global expansion', text: 'Expanding team and technology reach globally, targeting enterprise satellite operators, defense agencies, and smart city platforms.' },
]

export const research = [
  { title: 'Neural depth estimation', image: 'depth', text: 'Novel monocular depth estimation architecture tuned for nadir-view satellite imagery across varied altitude ranges.' },
  { title: 'Multi-modal fusion', image: 'fusion', text: 'Combining optical, SAR, and LiDAR modalities into unified feature representations for superior scene understanding.' },
  { title: 'Few-shot learning', image: 'samples', text: 'Rapid model adaptation to new geographic regions and sensor configurations with fewer than 50 labeled examples.' },
]

export const founders = [
  {
    name: 'Harish Raj Balraj', initials: 'HRB', role: 'Founder', skills: ['AI/ML', 'Product strategy', 'Cloud architecture'],
    quote: 'I am passionate about driving innovation in satellite communication and creating scalable technologies that shape the future of space-based connectivity.',
    linkedin: 'https://www.linkedin.com/in/harish-raj-balraj-6b554b351', email: 'harishrajb2007@gmail.com',
  },
  {
    name: 'Ganesh Gitaka', initials: 'GG', role: 'Co-founder', skills: ['AI/ML', 'Full stack dev', 'DevOps'],
    quote: 'I focus on engineering scalable and future-ready technologies that aim to transform satellite communication and data transfer systems.',
    linkedin: 'https://www.linkedin.com/in/ganesh-gitaka-64b38034b', email: 'ganesh.gitaka@gmail.com',
  },
]

export const benefits = [
  { title: '100% remote', text: 'Work from anywhere in the world. Async-first culture.' },
  { title: 'AI research budget', text: '$5,000/yr for papers, courses, and conferences.' },
  { title: 'Equity package', text: 'Early-stage equity in a space-tech company building the future.' },
  { title: 'Health coverage', text: 'Comprehensive health, dental, and vision for you and dependents.' },
  { title: 'Deep tech culture', text: 'Work alongside world-class researchers and engineers.' },
  { title: 'Fast-track growth', text: 'Grow fast in a startup environment where your work ships immediately.' },
]

export const social = [
  ['LinkedIn', 'https://www.linkedin.com/company/skyvonyx'],
  ['Twitter', 'https://twitter.com/skyvonyx'],
  ['GitHub', 'https://github.com/skyvonyx'],
]
